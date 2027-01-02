import { and, eq } from "drizzle-orm";
import { db } from "../src/db/index.ts";
import { mentorProgress } from "../src/db/schema.ts";
import { HIRAGANA_46, KATAKANA_46, JLPT_N5_KANJI_103 } from "../src/lib/japanN5Data.ts";

export interface CyberLesson {
  id: string;
  phase: string;
  title: string;
  summary: string;
  defensiveLab: string;
  durationMinutes: number;
  quiz: Array<{
    q: string;
    options: string[];
    answerIndex: number;
    explanation: string;
  }>;
}

// Strictly legal, ethical, defensive cybersecurity curriculum (isolated local labs only)
export const CYBERSECURITY_CURRICULUM: CyberLesson[] = [
  {
    id: "cyber-01-linux-hardening",
    phase: "Phase 1 · Foundations",
    title: "Linux Account, SSH & File Permission Hardening",
    summary: "Understand principle of least privilege, chmod/chown audits, and securing local SSH daemon configs.",
    defensiveLab: "In your own isolated VM, run `ls -la ~/.ssh`, verify `PermitRootLogin no` in `/etc/ssh/sshd_config`, and check world-writable files in `/tmp`.",
    durationMinutes: 30,
    quiz: [
      {
        q: "Which permission mode is safest for a private SSH key (~/.ssh/id_ed25519)?",
        options: ["0777", "0644", "0600", "0755"],
        answerIndex: 2,
        explanation: "SSH rejects private keys readable by group or others; 0600 restricts read/write strictly to the owner.",
      },
      {
        q: "What does the principle of least privilege recommend?",
        options: [
          "Run all apps as root to avoid permission errors",
          "Grant each user/service only the minimum permissions required",
          "Share one admin password across team devices",
          "Disable file ownership checks on development laptops",
        ],
        answerIndex: 1,
        explanation: "Limiting permissions shrinks the blast radius if an account or process is compromised.",
      },
    ],
  },
  {
    id: "cyber-02-networking-defense",
    phase: "Phase 1 · Foundations",
    title: "TCP/IP, Ports & Defensive Firewall Auditing",
    summary: "Map listening services on your own host, read socket states, and apply default-deny firewall rules.",
    defensiveLab: "On your local machine, inspect listening sockets with `ss -tulpn` and review firewall status with `ufw status verbose`.",
    durationMinutes: 35,
    quiz: [
      {
        q: "Which local Linux command lists open TCP/UDP listening sockets without sending network scans?",
        options: ["ss -tulpn", "rm -rf", "chmod -R", "mkfs.ext4"],
        answerIndex: 0,
        explanation: "`ss -tulpn` inspects the local kernel socket table directly and safely.",
      },
      {
        q: "What is the safest inbound default firewall policy for a personal workstation?",
        options: ["Allow all incoming", "Deny incoming, allow established/outgoing", "Disable firewall on Wi-Fi", "Open port 22 globally"],
        answerIndex: 1,
        explanation: "Default-deny inbound blocks unsolicited connections while keeping normal outbound browsing functional.",
      },
    ],
  },
  {
    id: "cyber-03-owasp-defense",
    phase: "Phase 2 · Web Defense",
    title: "OWASP Top 10 Defensive Controls",
    summary: "Prevent SQL injection, XSS, broken access control, and CSRF using parameterized queries, safe rendering, and auth checks.",
    defensiveLab: "Audit one of your own Express/React endpoints: verify server-side auth middleware, strict input validation, and parameterized ORM queries.",
    durationMinutes: 40,
    quiz: [
      {
        q: "What is the primary defense against SQL injection?",
        options: [
          "Hide database table names in frontend comments",
          "Use parameterized queries / prepared statements",
          "Convert SQL queries to Base64",
          "Validate inputs only in React state",
        ],
        answerIndex: 1,
        explanation: "Parameterized queries bind untrusted values as data rather than executable SQL syntax.",
      },
      {
        q: "Where must authorization (who can access a record) always be enforced?",
        options: ["Only in CSS hidden classes", "Only in React route guards", "On the server for every API request", "Inside localStorage"],
        answerIndex: 2,
        explanation: "Client checks are UX convenience only; attackers can call API endpoints directly.",
      },
    ],
  },
  {
    id: "cyber-04-logs-incident",
    phase: "Phase 3 · Detection & Response",
    title: "Log Analysis, Secrets Hygiene & Incident Basics",
    summary: "Read auth logs safely, rotate leaked keys immediately, and maintain secret-free backups.",
    defensiveLab: "Check recent local auth events with `journalctl -u ssh -n 20` (if SSH runs in your lab VM) and audit your `.env.example` for accidental secrets.",
    durationMinutes: 30,
    quiz: [
      {
        q: "If an API key is accidentally committed to a public repo, what is the FIRST step?",
        options: [
          "Just delete the file in a new commit and keep using the key",
          "Revoke and rotate the key immediately at the provider",
          "Rename the variable in `.env`",
          "Ignore it if the repo gets few views",
        ],
        answerIndex: 1,
        explanation: "Git history remains accessible; rotating/revoking the key immediately stops unauthorized use.",
      },
    ],
  },
];

export const JAPANESE_MINNA_LESSONS = [
  { lesson: 1, title: "Self-Introduction (はじめまして)", grammar: "N1 は N2 です / じゃありません / か" },
  { lesson: 2, title: "Demonstratives (これ・それ・あれ)", grammar: "これは N です / N1 の N2" },
  { lesson: 3, title: "Places & Shopping (ここ・そこ・あそこ)", grammar: "N は 場所 です / いくらですか" },
  { lesson: 4, title: "Time & Daily Routines (今何時ですか)", grammar: "〜時 〜分 / Vます・Vました" },
  { lesson: 5, title: "Movement & Travel (行きます・来ます)", grammar: "場所 へ 行きます / 手段 で" },
  { lesson: 6, title: "Everyday Actions (食べます・見ます)", grammar: "N を Vます / 一緒に Vませんか" },
  { lesson: 7, title: "Giving & Receiving (あげます・もらいます)", grammar: "道具 で / 言語 で 何ですか" },
  { lesson: 8, title: "Adjectives (い / な adjectives)", grammar: "N は い/な です / とても・あまり" },
];

export interface CyberTrackState {
  completedLessonIds: string[];
  quizScores: Record<string, { score: number; total: number; takenAt: string }>;
  totalMinutes: number;
  streakDays: number;
  lastStudyDate: string | null;
  revisionQueue: string[];
}

export interface JapaneseTrackState {
  masteredHiragana: string[];
  masteredKatakana: string[];
  masteredKanji: string[];
  completedMinnaLessons: number[];
  quizScores: Record<string, { score: number; total: number; takenAt: string }>;
  totalMinutes: number;
  lastStudyDate: string | null;
  revisionQueue: string[];
}

const DEFAULT_CYBER_STATE: CyberTrackState = {
  completedLessonIds: [],
  quizScores: {},
  totalMinutes: 0,
  streakDays: 0,
  lastStudyDate: null,
  revisionQueue: [],
};

const DEFAULT_JP_STATE: JapaneseTrackState = {
  masteredHiragana: [],
  masteredKatakana: [],
  masteredKanji: [],
  completedMinnaLessons: [],
  quizScores: {},
  totalMinutes: 0,
  lastStudyDate: null,
  revisionQueue: [],
};

export function getJapaneseCurriculumCounts() {
  return {
    hiraganaCount: HIRAGANA_46.length,
    katakanaCount: KATAKANA_46.length,
    kanjiCount: JLPT_N5_KANJI_103.length,
    minnaLessonCount: JAPANESE_MINNA_LESSONS.length,
  };
}

export function gradeCyberQuiz(lessonId: string, answers: number[]):
  | { ok: true; score: number; total: number; details: Array<{ correct: boolean; explanation: string }> }
  | { ok: false; error: string } {
  const lesson = CYBERSECURITY_CURRICULUM.find((l) => l.id === lessonId);
  if (!lesson) return { ok: false, error: "Lesson not found." };
  let score = 0;
  const details = lesson.quiz.map((q, idx) => {
    const correct = Number(answers[idx]) === q.answerIndex;
    if (correct) score += 1;
    return { correct, explanation: q.explanation };
  });
  return { ok: true, score, total: lesson.quiz.length, details };
}

export async function getMentorTrack<T extends Record<string, unknown>>(
  userId: number,
  track: "cybersecurity" | "japanese",
  fallback: T
): Promise<{ state: T; weeklyMinutes: number; lastStudiedAt: string | null }> {
  const rows = await db
    .select()
    .from(mentorProgress)
    .where(and(eq(mentorProgress.userId, userId), eq(mentorProgress.track, track)))
    .limit(1);
  if (!rows[0]) {
    return { state: { ...fallback }, weeklyMinutes: 0, lastStudiedAt: null };
  }
  return {
    state: { ...fallback, ...(rows[0].stateJson as Partial<T>) },
    weeklyMinutes: rows[0].weeklyMinutes || 0,
    lastStudiedAt: rows[0].lastStudiedAt ? rows[0].lastStudiedAt.toISOString() : null,
  };
}

export async function saveMentorTrack(
  userId: number,
  track: "cybersecurity" | "japanese",
  state: Record<string, unknown>,
  addMinutes = 0
): Promise<{ weeklyMinutes: number; lastStudiedAt: string }> {
  const existing = await db
    .select()
    .from(mentorProgress)
    .where(and(eq(mentorProgress.userId, userId), eq(mentorProgress.track, track)))
    .limit(1);
  const now = new Date();
  const prevMinutes = existing[0]?.weeklyMinutes || 0;
  const safeAdd = Math.max(0, Math.min(600, Math.round(Number(addMinutes) || 0)));
  // Reset weekly counter if last study was > 7 days ago
  const lastMs = existing[0]?.lastStudiedAt?.getTime() || 0;
  const resetWeek = lastMs > 0 && now.getTime() - lastMs > 7 * 86_400_000;
  const nextWeekly = (resetWeek ? 0 : prevMinutes) + safeAdd;

  await db
    .insert(mentorProgress)
    .values({
      userId,
      track,
      stateJson: state,
      weeklyMinutes: nextWeekly,
      lastStudiedAt: safeAdd > 0 ? now : existing[0]?.lastStudiedAt || now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [mentorProgress.userId, mentorProgress.track],
      set: {
        stateJson: state,
        weeklyMinutes: nextWeekly,
        lastStudiedAt: safeAdd > 0 ? now : existing[0]?.lastStudiedAt || now,
        updatedAt: now,
      },
    });

  return { weeklyMinutes: nextWeekly, lastStudiedAt: now.toISOString() };
}

export async function getMentorOverview(userId: number) {
  const [cyber, jp] = await Promise.all([
    getMentorTrack(userId, "cybersecurity", DEFAULT_CYBER_STATE as unknown as Record<string, unknown>),
    getMentorTrack(userId, "japanese", DEFAULT_JP_STATE as unknown as Record<string, unknown>),
  ]);
  const cyberState = cyber.state as unknown as CyberTrackState;
  const jpState = jp.state as unknown as JapaneseTrackState;
  const jpCounts = getJapaneseCurriculumCounts();

  const nextCyberLesson =
    CYBERSECURITY_CURRICULUM.find((l) => !cyberState.completedLessonIds.includes(l.id)) || null;
  const nextMinnaLesson =
    JAPANESE_MINNA_LESSONS.find((l) => !jpState.completedMinnaLessons.includes(l.lesson)) || null;

  return {
    cybersecurity: {
      completedLessons: cyberState.completedLessonIds.length,
      totalLessons: CYBERSECURITY_CURRICULUM.length,
      progressPct: Math.round((cyberState.completedLessonIds.length / CYBERSECURITY_CURRICULUM.length) * 100),
      totalMinutes: cyberState.totalMinutes,
      weeklyMinutes: cyber.weeklyMinutes,
      lastStudiedAt: cyber.lastStudiedAt,
      revisionCount: cyberState.revisionQueue.length,
      nextLesson: nextCyberLesson,
      state: cyberState,
    },
    japanese: {
      hiraganaMastered: jpState.masteredHiragana.length,
      hiraganaTotal: jpCounts.hiraganaCount,
      katakanaMastered: jpState.masteredKatakana.length,
      katakanaTotal: jpCounts.katakanaCount,
      kanjiMastered: jpState.masteredKanji.length,
      kanjiTotal: jpCounts.kanjiCount,
      minnaCompleted: jpState.completedMinnaLessons.length,
      minnaTotal: jpCounts.minnaLessonCount,
      totalMinutes: jpState.totalMinutes,
      weeklyMinutes: jp.weeklyMinutes,
      lastStudiedAt: jp.lastStudiedAt,
      revisionCount: jpState.revisionQueue.length,
      nextMinnaLesson,
      state: jpState,
    },
    weeklyReport: {
      totalMinutesThisWeek: cyber.weeklyMinutes + jp.weeklyMinutes,
      cyberWeeklyMinutes: cyber.weeklyMinutes,
      japaneseWeeklyMinutes: jp.weeklyMinutes,
      note:
        cyber.weeklyMinutes + jp.weeklyMinutes === 0
          ? "No study minutes logged yet this week. Complete a lesson or quiz to begin tracking."
          : `Logged ${cyber.weeklyMinutes}m in Cybersecurity and ${jp.weeklyMinutes}m in Japanese this week.`,
    },
  };
}
