import { randomUUID } from "node:crypto";
import { loadEnvConfig } from "@next/env";
import { neon } from "@neondatabase/serverless";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import { z } from "zod";
import { students, users } from "./schema/people";

loadEnvConfig(process.cwd());

const emailSchema = z.string().trim().toLowerCase().email();

function parseArgs(argv: string[]): { name: string; email: string; host: string } {
  let host = "";
  const positional: string[] = [];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i] ?? "";
    if (arg.startsWith("--host=")) {
      host = arg.slice("--host=".length).trim();
    } else if (arg === "--host") {
      host = (argv[i + 1] ?? "").trim();
      i += 1;
    } else if (arg.startsWith("-")) {
      throw new Error(`Unknown option: ${arg}`);
    } else {
      positional.push(arg);
    }
  }

  const [rawName = "", rawEmail = ""] = positional;
  const name = rawName.trim();
  const email = rawEmail.trim().toLowerCase();

  if (!name || !email || !host) {
    throw new Error(
      'Usage: npx tsx lib/db/createAdmin.ts "<name>" <email> --host=<db host>',
    );
  }

  const parsedEmail = emailSchema.safeParse(email);
  if (!parsedEmail.success) {
    throw new Error(`Invalid email address: ${rawEmail}`);
  }

  return { name, email: parsedEmail.data, host };
}

async function main(): Promise<void> {
  const { name, email, host } = parseArgs(process.argv.slice(2));

  const databaseUrl = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL_UNPOOLED (or DATABASE_URL) is not set.");
  }

  let connectedHost: string;
  try {
    connectedHost = new URL(databaseUrl).hostname;
  } catch {
    throw new Error("DATABASE_URL / DATABASE_URL_UNPOOLED is not a valid URL.");
  }

  console.log(`Connected database host: ${connectedHost}`);

  if (host.toLowerCase() !== connectedHost.toLowerCase()) {
    throw new Error(
      `Host mismatch: --host="${host}" does not match connected host "${connectedHost}". Aborting.`,
    );
  }

  const db = drizzle({ client: neon(databaseUrl) });

  const [existingUser] = await db
    .select({ id: users.id, role: users.role, name: users.name })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existingUser) {
    if (existingUser.role !== "admin") {
      throw new Error(
        `Refusing to create admin: ${email} already exists with role "${existingUser.role}".`,
      );
    }
    console.log(`Admin user already exists for ${email} (id: ${existingUser.id}).`);
    return;
  }

  const [existingStudent] = await db
    .select({ id: students.id })
    .from(students)
    .where(eq(students.email, email))
    .limit(1);

  if (existingStudent) {
    throw new Error(
      `Refusing to create admin: ${email} is already listed in students.`,
    );
  }

  const id = randomUUID();
  await db.insert(users).values({
    id,
    email,
    name,
    role: "admin",
  });

  console.log(`Created admin user "${name}" <${email}> (id: ${id}).`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
