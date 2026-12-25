import { describe, expect, it } from "vitest";
import {
  buildCsvTemplate,
  CSV_TEMPLATES,
  MAX_CSV_BYTES,
  MAX_CSV_ROWS,
  parseCsv,
} from "./csv";

describe("CSV parser", () => {
  it("parses standard comma-separated rows with trimmed values", () => {
    const csv = [
      "enrollment_no,full_name,email,program,division,admission_year,phone",
      "0827CI241031, Aarav Sharma , aarav@college.ac.in ,CSIT,CSIT-2,2024,9876543210",
    ].join("\n");

    const res = parseCsv(csv, CSV_TEMPLATES.students);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.separator).toBe(",");
    expect(res.rows).toEqual([
      {
        rowNumber: 2,
        values: {
          enrollment_no: "0827CI241031",
          full_name: "Aarav Sharma",
          email: "aarav@college.ac.in",
          program: "CSIT",
          division: "CSIT-2",
          admission_year: "2024",
          phone: "9876543210",
        },
      },
    ]);
  });

  it("supports BOM, CRLF, semicolon separator, and headers in any order and case", () => {
    const csv =
      "\uFEFFEmail;Full_Name;PROGRAM;division;Admission_Year;Enrollment_No;Phone\r\n" +
      "meera@college.ac.in;Meera Joshi;CSIT;CSIT-1;2024;0827CI241001;\r\n";

    const res = parseCsv(csv, CSV_TEMPLATES.students);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.separator).toBe(";");
    expect(res.rows[0]).toEqual({
      rowNumber: 2,
      values: {
        email: "meera@college.ac.in",
        full_name: "Meera Joshi",
        program: "CSIT",
        division: "CSIT-1",
        admission_year: "2024",
        enrollment_no: "0827CI241001",
        phone: "",
      },
    });
  });

  it("handles quotes, escaped quotes, commas, and line breaks inside quotes", () => {
    const csv = [
      "program,semester,kind,elective_group,subject_code,subject_name,short_name,unit_no,unit_title,topic",
      'CSIT,5,core,,CSIT-501,"Networking, ""TCP/IP""",CN,1,"Intro\nLayers","OSI, TCP/IP"',
      "CSIT,5,core,,CSIT-501,Networking,CN,1,Intro,Routing",
    ].join("\r\n");

    const res = parseCsv(csv, CSV_TEMPLATES.syllabus);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.rows[0]?.rowNumber).toBe(2);
    expect(res.rows[0]?.values.subject_name).toBe('Networking, "TCP/IP"');
    expect(res.rows[0]?.values.unit_title).toBe("Intro\nLayers");
    expect(res.rows[0]?.values.topic).toBe("OSI, TCP/IP");
    // Line break inside row 2 means row 3 starts on file line 4
    expect(res.rows[1]?.rowNumber).toBe(4);
  });

  it("reports missing required headers and unclosed quotes", () => {
    const missing = parseCsv("name,email\nA,a@b.com", CSV_TEMPLATES.teachers);
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.message).toContain("subject_code");
    }

    const unclosed = parseCsv(
      'name,email,subject_code,program,division,admission_year\n"A,a@b.com,CSIT-501,CSIT,CSIT-1,2024',
      CSV_TEMPLATES.teachers,
    );
    expect(unclosed).toEqual({
      ok: false,
      message: "Row 2 has an unclosed quote.",
    });
  });

  it("enforces the 500 row limit and 500 KB byte limit", () => {
    const header = "name,email,subject_code,program,division,admission_year";
    const rows501 = Array.from(
      { length: MAX_CSV_ROWS + 1 },
      (_, i) => `Teacher ${i},t${i}@college.ac.in,CSIT-501,CSIT,CSIT-1,2024`,
    );
    const overRows = parseCsv([header, ...rows501].join("\n"), CSV_TEMPLATES.teachers);
    expect(overRows).toEqual({
      ok: false,
      message: "File has 501 rows. Maximum is 500 rows per import.",
    });

    const overBytes = parseCsv("a".repeat(MAX_CSV_BYTES + 1), CSV_TEMPLATES.teachers);
    expect(overBytes).toEqual({
      ok: false,
      message: "File is larger than 500 KB. Split it into smaller files.",
    });
  });

  it("generates templates for all three import kinds", () => {
    expect(buildCsvTemplate("students")).toBe(
      "enrollment_no,full_name,email,program,division,admission_year,phone\n",
    );
    expect(buildCsvTemplate("teachers")).toBe(
      "name,email,subject_code,program,division,admission_year\n",
    );
    expect(buildCsvTemplate("syllabus")).toBe(
      "program,semester,kind,elective_group,subject_code,subject_name,short_name,unit_no,unit_title,topic\n",
    );
  });
});
