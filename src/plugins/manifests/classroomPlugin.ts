import {
  listClassroomAnnouncements,
  listClassroomCourses,
  listClassroomCourseWork,
  listClassroomSubmissions,
} from "../../lib/workspaceApi";
import { getWorkspaceAccessTokenSync } from "../../lib/workspaceAuth";
import { PluginManifest } from "../types";

export const classroomPlugin: PluginManifest = {
  id: "classroom",
  name: "Google Classroom",
  iconKey: "classroom",
  category: "Learning",
  description: "View enrolled Classroom courses, assignments, due dates, announcements, and submission status.",
  version: "1.0.0",
  isBuiltin: true,
  googleServiceId: "classroom",
  requiredScopes: [
    "https://www.googleapis.com/auth/classroom.courses.readonly",
    "https://www.googleapis.com/auth/classroom.coursework.me",
    "https://www.googleapis.com/auth/classroom.announcements.readonly",
    "https://www.googleapis.com/auth/classroom.student-submissions.me.readonly",
  ],
  permissionsSummary: [
    "Read enrolled Classroom courses, assignments & due dates",
    "View course announcements and submission grades",
  ],
  dataDisclosure: {
    reads: "Classroom course names, coursework prompts, announcements & submission states",
    writes: "Read-only (does not submit or modify coursework)",
    sentToModel: "Only course info and assignments queried in chat",
  },
  quickActions: [
    { id: "classroom_courses", label: "My courses", prompt: "@classroom List my Google Classroom courses" },
    { id: "classroom_work", label: "Check assignments", prompt: "@classroom Show my Classroom courses and upcoming coursework" },
  ],
  settingsSchema: [
    {
      key: "courseStateFilter",
      label: "Course State Filter",
      type: "select",
      defaultValue: "ACTIVE",
      options: [
        { label: "Active Courses Only", value: "ACTIVE" },
        { label: "Archived Courses Only", value: "ARCHIVED" },
        { label: "All Courses", value: "ALL" },
      ],
    },
    {
      key: "maxItems",
      label: "Max Items per Course",
      type: "number",
      defaultValue: 20,
      min: 5,
      max: 50,
    },
    {
      key: "highlightDueSoonDays",
      label: "Due Soon Warning Window (days)",
      type: "number",
      defaultValue: 3,
      min: 1,
      max: 14,
    },
  ],
  tools: [
    {
      name: "classroom_list_courses",
      description: "List enrolled Google Classroom courses.",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {
          state: { type: "string", description: "ACTIVE, ARCHIVED, or ALL." },
        },
      },
      execute: async (args, ctx) => {
        const token = getWorkspaceAccessTokenSync();
        if (!token) return { toolResponse: { ok: false, error: "Google Classroom is not connected." } };
        const state = String(args.state || ctx.settings.courseStateFilter || "ACTIVE");
        const courses = await listClassroomCourses(token, state, Number(ctx.settings.maxItems || 20));
        return {
          summary: `Loaded ${courses.length} Classroom course(s)`,
          toolResponse: { ok: true, count: courses.length, courses },
        };
      },
    },
    {
      name: "classroom_list_coursework",
      description: "List assignments and due dates for a Google Classroom course ID.",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {
          courseId: { type: "string", description: "Classroom Course ID." },
        },
        required: ["courseId"],
      },
      execute: async (args, ctx) => {
        const token = getWorkspaceAccessTokenSync();
        if (!token) return { toolResponse: { ok: false, error: "Google Classroom is not connected." } };
        const items = await listClassroomCourseWork(
          token,
          String(args.courseId || ""),
          Number(ctx.settings.maxItems || 20)
        );
        return {
          summary: `Loaded ${items.length} coursework item(s)`,
          toolResponse: { ok: true, count: items.length, courseWork: items },
        };
      },
    },
    {
      name: "classroom_list_announcements",
      description: "List recent announcements in a Google Classroom course.",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {
          courseId: { type: "string", description: "Classroom Course ID." },
        },
        required: ["courseId"],
      },
      execute: async (args, ctx) => {
        const token = getWorkspaceAccessTokenSync();
        if (!token) return { toolResponse: { ok: false, error: "Google Classroom is not connected." } };
        const items = await listClassroomAnnouncements(
          token,
          String(args.courseId || ""),
          Number(ctx.settings.maxItems || 15)
        );
        return {
          summary: `Loaded ${items.length} announcement(s)`,
          toolResponse: { ok: true, count: items.length, announcements: items },
        };
      },
    },
    {
      name: "classroom_list_submissions",
      description: "Check your submission status and grade for an assignment.",
      riskTier: "read",
      parameters: {
        type: "object",
        properties: {
          courseId: { type: "string", description: "Classroom Course ID." },
          courseWorkId: { type: "string", description: "Coursework ID." },
        },
        required: ["courseId", "courseWorkId"],
      },
      execute: async (args) => {
        const token = getWorkspaceAccessTokenSync();
        if (!token) return { toolResponse: { ok: false, error: "Google Classroom is not connected." } };
        const submissions = await listClassroomSubmissions(
          token,
          String(args.courseId || ""),
          String(args.courseWorkId || "")
        );
        return {
          summary: `Checked ${submissions.length} submission(s)`,
          toolResponse: { ok: true, submissions },
        };
      },
    },
  ],
};
