"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cx } from "@/components/assignments/classes";
import { ghostButtonSm, inkButtonSm } from "@/components/notes/styles";
import { subjectBg } from "@/components/subjects/format";
import type {
  TutorConversationRow,
  TutorPageData,
  TutorSource,
  TutorSubject,
  TutorUIMessage,
} from "@/components/tutor/types";
import { PlusIcon } from "@/components/ui/icons";
import { parseTutorError, step } from "./format";
import { HistoryIcon } from "./icons";
import { TutorComposer } from "./TutorComposer";
import { TutorEmptyState } from "./TutorEmptyState";
import { TutorMessageList } from "./TutorMessageList";
import { HISTORY_PANEL_ID, HistorySidePanel, SourceSidePanel } from "./TutorPanels";

const HISTORY_TRIGGER_ID = "tutor-history-trigger";
const BOTTOM_THRESHOLD_PX = 96;

type OpenSourceState = {
  source: TutorSource;
  key: string;
  returnFocusId: string;
};

type NewChatOverride = {
  seq: number;
  subjectId: string | null;
};

type LiveStatus = {
  seq: number;
  text: string;
};

function isDocumentAtBottom(): boolean {
  const doc = document.documentElement;
  return doc.scrollHeight - (window.scrollY + window.innerHeight) <= BOTTOM_THRESHOLD_PX;
}

function scrollDocumentToBottom(smooth: boolean) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({
    top: document.documentElement.scrollHeight,
    behavior: smooth && !reduced ? "smooth" : "auto",
  });
}

function tutorUrl(subjectId: string | null): string {
  return subjectId ? `/tutor?subject=${encodeURIComponent(subjectId)}` : "/tutor";
}

export type TutorScreenProps = {
  data: TutorPageData;
  initialSubjectId: string | null;
};

export function TutorScreen({ data, initialSubjectId }: TutorScreenProps) {
  const router = useRouter();

  const [conversations, setConversations] = useState<TutorConversationRow[]>(data.conversations);
  const [prevDataConversations, setPrevDataConversations] = useState(data.conversations);
  if (data.conversations !== prevDataConversations) {
    setPrevDataConversations(data.conversations);
    setConversations(data.conversations);
  }

  const [usedQuestions, setUsedQuestions] = useState(data.usage.used);
  const [prevDataUsed, setPrevDataUsed] = useState(data.usage.used);
  if (data.usage.used !== prevDataUsed) {
    setPrevDataUsed(data.usage.used);
    setUsedQuestions(data.usage.used);
  }

  const [configured, setConfigured] = useState(data.configured);
  const [prevDataConfigured, setPrevDataConfigured] = useState(data.configured);
  if (data.configured !== prevDataConfigured) {
    setPrevDataConfigured(data.configured);
    setConfigured(data.configured);
  }

  const [globalLimitReached, setGlobalLimitReached] = useState(false);
  const [signedOut, setSignedOut] = useState(false);

  const serverActiveId = data.active?.id ?? null;
  const [prevServerActiveId, setPrevServerActiveId] = useState(serverActiveId);
  const [prevInitialSubjectId, setPrevInitialSubjectId] = useState(initialSubjectId);

  const [newSeq, setNewSeq] = useState(0);
  const [newChatOverride, setNewChatOverride] = useState<NewChatOverride | null>(null);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(
    data.active?.subjectId ?? initialSubjectId,
  );
  const [activeConversationId, setActiveConversationId] = useState<string | null>(serverActiveId);
  const [chatHasMessages, setChatHasMessages] = useState(
    (data.active?.messages.length ?? 0) > 0,
  );

  if (serverActiveId !== prevServerActiveId) {
    setPrevServerActiveId(serverActiveId);
    setPrevInitialSubjectId(initialSubjectId);
    setNewChatOverride(null);
    setSelectedSubjectId(data.active?.subjectId ?? initialSubjectId);
    setActiveConversationId(serverActiveId);
    setChatHasMessages((data.active?.messages.length ?? 0) > 0);
  } else if (initialSubjectId !== prevInitialSubjectId) {
    setPrevInitialSubjectId(initialSubjectId);
    if (serverActiveId === null && newChatOverride === null) {
      setSelectedSubjectId(initialSubjectId);
    }
  }

  const [historyOpen, setHistoryOpen] = useState(false);
  const [openSource, setOpenSource] = useState<OpenSourceState | null>(null);
  const [liveStatus, setLiveStatus] = useState<LiveStatus | null>(null);
  const liveSeqRef = useRef(0);

  const announce = useCallback((text: string) => {
    liveSeqRef.current += 1;
    setLiveStatus({ seq: liveSeqRef.current, text });
  }, []);

  const chatKey = newChatOverride
    ? `new-${newChatOverride.seq}`
    : data.active
      ? `conv-${data.active.id}`
      : "new-0";
  const initialMessages = newChatOverride ? [] : (data.active?.messages ?? []);
  const initialConversationId = newChatOverride ? null : (data.active?.id ?? null);

  const limit = data.usage.limit;
  const remaining = Math.max(0, limit - usedQuestions);
  const studentLimitReached = usedQuestions >= limit;
  const limitReached = studentLimitReached || globalLimitReached;
  const limitMessage = globalLimitReached
    ? "The department daily limit is reached. Resets at midnight."
    : studentLimitReached
      ? `You've used all ${limit} questions for today. Resets at midnight.`
      : null;

  const activeSubject = useMemo(
    () => data.subjects.find((s) => s.id === selectedSubjectId) ?? null,
    [data.subjects, selectedSubjectId],
  );

  function startNewChat(subjectId: string | null) {
    const nextSeq = newSeq + 1;
    setNewSeq(nextSeq);
    setNewChatOverride({ seq: nextSeq, subjectId });
    setSelectedSubjectId(subjectId);
    setActiveConversationId(null);
    setChatHasMessages(false);
    setOpenSource(null);
    window.history.replaceState(null, "", tutorUrl(subjectId));
  }

  function handleSelectSubject(nextSubjectId: string | null) {
    if (nextSubjectId === selectedSubjectId) return;
    if (chatHasMessages || activeConversationId !== null) {
      startNewChat(nextSubjectId);
      return;
    }
    setSelectedSubjectId(nextSubjectId);
    window.history.replaceState(null, "", tutorUrl(nextSubjectId));
  }

  function handleSelectConversation(id: string) {
    setHistoryOpen(false);
    if (id === activeConversationId) return;

    if (data.active && id === data.active.id && newChatOverride !== null) {
      setNewChatOverride(null);
      setSelectedSubjectId(data.active.subjectId);
      setActiveConversationId(data.active.id);
      setChatHasMessages(data.active.messages.length > 0);
      setOpenSource(null);
      window.history.replaceState(null, "", `/tutor?c=${encodeURIComponent(id)}`);
      return;
    }

    setOpenSource(null);
    router.push(`/tutor?c=${encodeURIComponent(id)}`);
  }

  function handleDeletedConversation(deletedId: string) {
    setConversations((prev) => prev.filter((item) => item.id !== deletedId));
    if (deletedId === activeConversationId) {
      startNewChat(selectedSubjectId);
    }
  }

  const handleConversationCreated = useCallback((row: TutorConversationRow) => {
    setActiveConversationId(row.id);
    setConversations((prev) => {
      const rest = prev.filter((item) => item.id !== row.id);
      return [row, ...rest];
    });
  }, []);

  const handleUsageIncrement = useCallback(() => {
    setUsedQuestions((prev) => Math.min(limit, prev + 1));
  }, [limit]);

  const handleLimitReached = useCallback(
    (reason: "student" | "global") => {
      if (reason === "global") {
        setGlobalLimitReached(true);
      } else {
        setUsedQuestions(limit);
      }
    },
    [limit],
  );

  const handleOpenSource = useCallback((source: TutorSource, key: string, returnFocusId: string) => {
    setHistoryOpen(false);
    setOpenSource((current) =>
      current && current.key === key ? null : { source, key, returnFocusId },
    );
  }, []);

  const eyebrow = !configured
    ? "AI tutor · Not set up"
    : signedOut
      ? "Session ended"
      : `${remaining} of ${limit} questions left today`;

  return (
    <>
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {liveStatus ? <span key={liveStatus.seq}>{liveStatus.text}</span> : null}
      </div>

      <main
        className={cx(
          "flex w-full flex-1 flex-col gap-5 px-4.5 pt-screen md:px-8 xl:px-12",
          configured && !signedOut ? "pb-tutor" : "pb-screen",
        )}
      >
        <header style={step(0)} className="stagger grid animate-fade-up gap-4">
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono text-label tracking-label text-muted uppercase">
              {eyebrow}
            </span>
          </div>

          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between md:gap-6">
            <h1 className="font-display text-screen-title font-black tracking-display text-ink">
              Tutor
            </h1>

            <div className="flex flex-wrap items-center gap-2">
              <button
                id={HISTORY_TRIGGER_ID}
                type="button"
                data-panel-trigger
                aria-expanded={historyOpen}
                aria-controls={HISTORY_PANEL_ID}
                onClick={() => {
                  setOpenSource(null);
                  setHistoryOpen((cur) => !cur);
                }}
                className={ghostButtonSm}
              >
                <HistoryIcon className="size-3.5" />
                <span>Past chats</span>
                {conversations.length > 0 ? (
                  <span className="rounded-pill bg-line px-1.75 py-0.5 font-mono text-mono-2xs text-ink tabular-nums">
                    {conversations.length}
                  </span>
                ) : null}
              </button>

              {configured && !signedOut ? (
                <button
                  type="button"
                  onClick={() => {
                    setHistoryOpen(false);
                    startNewChat(selectedSubjectId);
                  }}
                  className={inkButtonSm}
                >
                  <PlusIcon className="size-3.5" />
                  <span>New chat</span>
                </button>
              ) : null}
            </div>
          </div>
        </header>

        <div
          style={step(1)}
          role="group"
          aria-label="Filter tutor by subject"
          className="no-scrollbar stagger flex max-w-full animate-fade-up flex-nowrap items-center gap-1.5 overflow-x-auto border-y border-line py-3 sm:flex-wrap"
        >
          <button
            type="button"
            aria-pressed={selectedSubjectId === null}
            onClick={() => handleSelectSubject(null)}
            className={cx(
              "inline-flex h-8.5 flex-none items-center gap-1.75 rounded-pill border px-3.5 text-small font-semibold whitespace-nowrap transition-colors duration-fast active:scale-96",
              selectedSubjectId === null
                ? "border-ink bg-surface text-ink before:size-1.5 before:rounded-full before:bg-ink"
                : "border-line bg-transparent text-muted hover:border-ink hover:text-ink",
            )}
          >
            All
          </button>

          {data.subjects.map((subject) => {
            const pressed = selectedSubjectId === subject.id;
            return (
              <button
                key={subject.id}
                type="button"
                title={subject.name}
                aria-pressed={pressed}
                onClick={() => handleSelectSubject(subject.id)}
                className={cx(
                  "inline-flex h-8.5 flex-none items-center gap-1.5 rounded-pill border px-3 text-hint font-bold whitespace-nowrap transition-colors duration-fast active:scale-96",
                  pressed
                    ? `border-transparent text-on-sub ${subjectBg(subject.colorIndex)}`
                    : "border-line bg-surface text-muted hover:border-ink hover:text-ink",
                )}
              >
                {!pressed ? (
                  <span aria-hidden="true" className={cx("size-2 rounded-full", subjectBg(subject.colorIndex))} />
                ) : null}
                <span>{subject.shortName}</span>
              </button>
            );
          })}
        </div>

        <div className="mx-auto flex w-full max-w-column flex-1 flex-col">
          {signedOut ? (
            <section
              style={step(2)}
              role="alert"
              className="stagger grid animate-fade-up justify-items-start gap-3 py-8"
            >
              <h2 className="text-section font-extrabold text-ink">You&apos;re signed out.</h2>
              <p className="max-w-lg text-small text-muted">
                Sign in again to continue asking questions about your syllabus.
              </p>
              <Link href="/login" className={`${inkButtonSm} mt-1`}>
                Sign in
              </Link>
            </section>
          ) : !configured ? (
            <section
              style={step(2)}
              className="stagger grid animate-fade-up justify-items-start gap-3 py-8"
            >
              <h2 className="text-section font-extrabold text-ink">AI tutor isn&apos;t set up yet.</h2>
              <p className="max-w-lg text-small text-muted">
                Your syllabus, notes, and class materials are ready to use while AI setup is pending.
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <Link href="/materials" className={ghostButtonSm}>
                  Materials
                </Link>
                <Link href="/notes" className={ghostButtonSm}>
                  Notes
                </Link>
              </div>
            </section>
          ) : (
            <TutorChatSession
              key={chatKey}
              chatKey={chatKey}
              initialConversationId={initialConversationId}
              initialMessages={initialMessages}
              subjectId={selectedSubjectId}
              activeSubject={activeSubject}
              subjects={data.subjects}
              hasMaterial={data.hasMaterial}
              limitReached={limitReached}
              limitMessage={limitMessage}
              openSourceKey={openSource?.key ?? null}
              onOpenSource={handleOpenSource}
              onConversationCreated={handleConversationCreated}
              onHasMessagesChange={setChatHasMessages}
              onUsageIncrement={handleUsageIncrement}
              onLimitReached={handleLimitReached}
              onNotConfigured={() => setConfigured(false)}
              onUnauthorized={() => setSignedOut(true)}
              onLiveAnnounce={announce}
            />
          )}
        </div>
      </main>

      <SourceSidePanel
        open={openSource !== null}
        source={openSource?.source ?? null}
        contentKey={openSource?.key ?? "none"}
        returnFocusId={openSource?.returnFocusId}
        onClose={() => setOpenSource(null)}
      />

      <HistorySidePanel
        open={historyOpen}
        conversations={conversations}
        currentConversationId={activeConversationId}
        subjects={data.subjects}
        now={data.now}
        returnFocusId={HISTORY_TRIGGER_ID}
        onClose={() => setHistoryOpen(false)}
        onSelectConversation={handleSelectConversation}
        onNewChat={() => startNewChat(selectedSubjectId)}
        onDeletedConversation={handleDeletedConversation}
        onUnauthorized={() => setSignedOut(true)}
      />
    </>
  );
}

type TutorChatSessionProps = {
  chatKey: string;
  initialConversationId: string | null;
  initialMessages: TutorUIMessage[];
  subjectId: string | null;
  activeSubject: TutorSubject | null;
  subjects: TutorSubject[];
  hasMaterial: boolean;
  limitReached: boolean;
  limitMessage: string | null;
  openSourceKey: string | null;
  onOpenSource: (source: TutorSource, key: string, returnFocusId: string) => void;
  onConversationCreated: (row: TutorConversationRow) => void;
  onHasMessagesChange: (hasMessages: boolean) => void;
  onUsageIncrement: () => void;
  onLimitReached: (reason: "student" | "global") => void;
  onNotConfigured: () => void;
  onUnauthorized: () => void;
  onLiveAnnounce: (text: string) => void;
};

function TutorChatSession({
  chatKey,
  initialConversationId,
  initialMessages,
  subjectId,
  activeSubject,
  subjects,
  hasMaterial,
  limitReached,
  limitMessage,
  openSourceKey,
  onOpenSource,
  onConversationCreated,
  onHasMessagesChange,
  onUsageIncrement,
  onLimitReached,
  onNotConfigured,
  onUnauthorized,
  onLiveAnnounce,
}: TutorChatSessionProps) {
  const [input, setInput] = useState("");
  const [pinnedToBottom, setPinnedToBottom] = useState(true);
  const [hasNewTextAfterStream, setHasNewTextAfterStream] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const conversationIdRef = useRef<string | null>(initialConversationId);
  const subjectIdRef = useRef<string | null>(subjectId);
  const isAtBottomRef = useRef(true);

  useEffect(() => {
    subjectIdRef.current = subjectId;
  }, [subjectId]);

  const [transport] = useState(
    () =>
      new DefaultChatTransport<TutorUIMessage>({
        api: "/api/tutor",
        prepareSendMessagesRequest: ({ messages }) => {
          const lastUser = [...messages].reverse().find((m) => m.role === "user");
          const message =
            lastUser?.parts
              .filter((p): p is { type: "text"; text: string } => p.type === "text")
              .map((p) => p.text)
              .join("") ?? "";

          return {
            body: {
              conversationId: conversationIdRef.current,
              subjectId: subjectIdRef.current,
              message,
            },
          };
        },
      }),
  );

  const { messages, sendMessage, status, stop, error, regenerate, clearError } =
    useChat<TutorUIMessage>({
      id: chatKey,
      messages: initialMessages,
      transport,
      onData: (dataPart) => {
        if (dataPart.type === "data-conversation") {
          const { id, title } = dataPart.data;
          conversationIdRef.current = id;
          onConversationCreated({
            id,
            title,
            subjectId: subjectIdRef.current,
            updatedAt: new Date().toISOString(),
          });
          window.history.replaceState(null, "", `/tutor?c=${encodeURIComponent(id)}`);
        }
      },
      onFinish: ({ isAbort, isError }) => {
        if (isAbort || isError) return;
        onUsageIncrement();
        onLiveAnnounce("Answer ready.");
        if (!isAtBottomRef.current) {
          setHasNewTextAfterStream(true);
        }
      },
      onError: (err) => {
        const parsed = parseTutorError(err);
        if (parsed.code === "UNAUTHORIZED") {
          onUnauthorized();
        } else if (parsed.code === "AI_NOT_CONFIGURED") {
          onNotConfigured();
        } else if (parsed.code === "LIMIT_STUDENT") {
          onLimitReached("student");
        } else if (parsed.code === "LIMIT_GLOBAL") {
          onLimitReached("global");
        }
      },
    });

  // Track window scroll so streaming follows only while the reader is at the bottom.
  useEffect(() => {
    const onScroll = () => {
      const atBottom = isDocumentAtBottom();
      isAtBottomRef.current = atBottom;
      setPinnedToBottom(atBottom);
      if (atBottom) {
        setHasNewTextAfterStream(false);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Follow the live stream while pinned to the bottom.
  useEffect(() => {
    if ((status === "streaming" || status === "submitted") && pinnedToBottom) {
      scrollDocumentToBottom(false);
    }
  }, [messages, status, pinnedToBottom]);

  const waiting = status === "submitted";
  const streaming = status === "streaming";
  const parsedError = error ? parseTutorError(error) : null;
  const inlineErrorMessage =
    parsedError &&
    parsedError.code !== "LIMIT_STUDENT" &&
    parsedError.code !== "LIMIT_GLOBAL" &&
    parsedError.code !== "AI_NOT_CONFIGURED" &&
    parsedError.code !== "UNAUTHORIZED"
      ? parsedError.message
      : null;

  const showNewText = !pinnedToBottom && (streaming || hasNewTextAfterStream);

  function handleSend() {
    const trimmed = input.trim();
    if (!trimmed || trimmed.length > 1000 || limitReached || waiting || streaming) return;
    if (error) clearError();
    isAtBottomRef.current = true;
    setPinnedToBottom(true);
    setHasNewTextAfterStream(false);
    onHasMessagesChange(true);
    setInput("");
    void sendMessage({ text: trimmed });
    requestAnimationFrame(() => scrollDocumentToBottom(true));
  }

  function handleRetry() {
    clearError();
    isAtBottomRef.current = true;
    setPinnedToBottom(true);
    setHasNewTextAfterStream(false);
    void regenerate();
  }

  function handlePickQuestion(question: string) {
    setInput(question);
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus({ preventScroll: true });
      el.setSelectionRange(question.length, question.length);
    });
  }

  function handleScrollToBottom() {
    isAtBottomRef.current = true;
    setPinnedToBottom(true);
    setHasNewTextAfterStream(false);
    scrollDocumentToBottom(true);
  }

  const placeholder = limitReached
    ? "Daily limit reached"
    : activeSubject
      ? `Ask about ${activeSubject.shortName}…`
      : "Ask about your syllabus…";

  return (
    <>
      {messages.length === 0 ? (
        <TutorEmptyState
          activeSubject={activeSubject}
          subjects={subjects}
          hasMaterial={hasMaterial}
          onPickQuestion={handlePickQuestion}
        />
      ) : (
        <TutorMessageList
          messages={messages}
          waiting={waiting}
          streaming={streaming}
          errorMessage={inlineErrorMessage}
          onRetry={handleRetry}
          openSourceKey={openSourceKey}
          onOpenSource={onOpenSource}
        />
      )}

      <TutorComposer
        value={input}
        onChange={setInput}
        onSend={handleSend}
        onStop={() => void stop()}
        waiting={waiting}
        streaming={streaming}
        disabled={limitReached}
        limitMessage={limitMessage}
        placeholder={placeholder}
        showNewText={showNewText}
        onScrollToBottom={handleScrollToBottom}
        textareaRef={textareaRef}
      />
    </>
  );
}
