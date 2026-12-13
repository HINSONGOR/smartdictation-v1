import type { KnowledgeRepository } from "@/lib/data";
import { ServiceError } from "@/lib/errors";
import { dateKey, schoolYearOf } from "@/lib/planner/plannerRules";
import { createId, nowIso } from "@/lib/utils/id";
import { DICTATION_LIMITS, KNOWLEDGE_KINDS, KNOWLEDGE_LIMITS, isWordKind, type DictationLanguage, type KnowledgeInput, type KnowledgeItem } from "@/types";

/** 個人溫習知識庫: a student's notes, worked examples, Q&A cards and vocabulary. */
export class KnowledgeService {
  constructor(private readonly items: KnowledgeRepository) {}

  /** Pinned first, then most recently changed. */
  async list(studentId: string): Promise<KnowledgeItem[]> {
    return (await this.items.listByStudent(studentId)).sort(
      (a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.updatedAt.localeCompare(a.updatedAt),
    );
  }

  async get(studentId: string, id: string): Promise<KnowledgeItem | null> {
    return this.items.getForStudent(studentId, id);
  }

  async create(studentId: string, input: KnowledgeInput): Promise<KnowledgeItem> {
    const now = nowIso();
    const item: KnowledgeItem = {
      id: createId(),
      studentId,
      ...this.validate(input),
      schoolYear: schoolYearOf(dateKey(new Date())),
      createdAt: now,
      updatedAt: now,
    };
    await this.items.save(item);
    return item;
  }

  /** Add several items (e.g. from a scanned worksheet). All are checked before any is saved. */
  async createMany(studentId: string, inputs: KnowledgeInput[]): Promise<KnowledgeItem[]> {
    const clean = inputs.map((input) => this.validate(input));
    const now = nowIso();
    const schoolYear = schoolYearOf(dateKey(new Date()));
    const items = clean.map((c) => ({ id: createId(), studentId, ...c, schoolYear, createdAt: now, updatedAt: now }));
    for (const item of items) await this.items.save(item);
    return items;
  }

  /** Add a ready-made pack; items with a title already in the library are skipped. Returns how many were added. */
  async addPack(studentId: string, inputs: KnowledgeInput[]): Promise<number> {
    const have = new Set((await this.items.listByStudent(studentId)).map((i) => i.title));
    const fresh = inputs.filter((i) => !have.has(i.title));
    await this.createMany(studentId, fresh);
    return fresh.length;
  }

  /**
   * A pack may move its words to another kind (e.g. 生字 → 考試詞語): items already added from it
   * (same title and topic) follow. Returns how many changed.
   */
  async alignPackKinds(studentId: string, inputs: KnowledgeInput[]): Promise<number> {
    const key = (i: { topic?: string; title: string }) => `${i.topic ?? ""}\u0000${i.title}`;
    const want = new Map(inputs.map((i) => [key(i), i.kind]));
    let changed = 0;
    for (const item of await this.items.listByStudent(studentId)) {
      const kind = want.get(key(item));
      if (!kind || kind === item.kind || !isWordKind(kind) || !isWordKind(item.kind)) continue;
      await this.items.save({ ...item, kind, updatedAt: nowIso() });
      changed++;
    }
    return changed;
  }

  async update(studentId: string, id: string, input: KnowledgeInput): Promise<KnowledgeItem> {
    const item = await this.require(studentId, id);
    const { subjectId: _s, topic: _t, answer: _a, examples: _e, pinned: _p, ...kept } = item;
    void [_s, _t, _a, _e, _p];
    const updated: KnowledgeItem = { ...kept, ...this.validate(input), updatedAt: nowIso() };
    await this.items.save(updated);
    return updated;
  }

  async setPinned(studentId: string, id: string, pinned: boolean): Promise<KnowledgeItem> {
    const item = await this.require(studentId, id);
    const updated: KnowledgeItem = { ...item, updatedAt: nowIso() };
    if (pinned) updated.pinned = true;
    else delete updated.pinned;
    await this.items.save(updated);
    return updated;
  }

  /** Review mode: the student knew it (識) or not (唔識). */
  async recordReview(studentId: string, id: string, knew: boolean): Promise<KnowledgeItem> {
    const item = await this.require(studentId, id);
    const now = nowIso();
    const updated: KnowledgeItem = knew
      ? { ...item, known: (item.known ?? 0) + 1, lastReviewedAt: now }
      : { ...item, unknown: (item.unknown ?? 0) + 1, lastReviewedAt: now };
    await this.items.save(updated);
    return updated;
  }

  async remove(studentId: string, id: string): Promise<void> {
    await this.items.removeForStudent(studentId, id);
  }

  private async require(studentId: string, id: string): Promise<KnowledgeItem> {
    const item = await this.items.getForStudent(studentId, id);
    if (!item) throw new ServiceError("knowledge.notFound");
    return item;
  }

  private validate(input: KnowledgeInput): Omit<KnowledgeItem, "id" | "studentId" | "schoolYear" | "createdAt" | "updatedAt"> {
    const kind = KNOWLEDGE_KINDS.includes(input.kind) ? input.kind : "note";
    const title = input.title.trim();
    const body = input.body.trim();
    const answer = input.answer?.trim() ?? "";
    const topic = input.topic?.trim() ?? "";
    if (!title) throw new ServiceError("knowledge.titleRequired");
    if (title.length > KNOWLEDGE_LIMITS.titleMaxLength || topic.length > KNOWLEDGE_LIMITS.topicMaxLength) {
      throw new ServiceError("knowledge.tooLong");
    }
    if (body.length > KNOWLEDGE_LIMITS.bodyMaxLength || answer.length > KNOWLEDGE_LIMITS.answerMaxLength) {
      throw new ServiceError("knowledge.tooLong");
    }
    if ((kind === "note" || kind === "example") && !body) throw new ServiceError("knowledge.bodyRequired");
    if ((kind === "example" || kind === "qa") && !answer) throw new ServiceError("knowledge.answerRequired");
    const examples =
      isWordKind(kind)
        ? (input.examples ?? [])
            .map((e) => e.trim().slice(0, KNOWLEDGE_LIMITS.exampleMaxLength))
            .filter(Boolean)
            .slice(0, KNOWLEDGE_LIMITS.maxExamples)
        : [];
    return {
      kind,
      title,
      body,
      ...(input.subjectId ? { subjectId: input.subjectId } : {}),
      ...(topic ? { topic } : {}),
      ...(answer && kind !== "note" && !isWordKind(kind) ? { answer } : {}),
      ...(examples.length ? { examples } : {}),
      ...(input.pinned ? { pinned: true } : {}),
    };
  }
}

/** Dictation language for vocabulary: from the subject, else from the words themselves. */
export function vocabLanguage(items: Pick<KnowledgeItem, "subjectId" | "title">[]): DictationLanguage {
  if (items.some((i) => i.subjectId === "english")) return "en";
  if (items.some((i) => i.subjectId === "chinese")) return "zh";
  return items.some((i) => /\p{Script=Han}/u.test(i.title)) ? "zh" : "en";
}

/** Word list text for a new dictation list: one "word | meaning" per line. */
export function vocabItemsText(items: Pick<KnowledgeItem, "kind" | "title" | "body">[]): string {
  return items
    .filter((i) => isWordKind(i.kind))
    .map((i) => {
      const hint = i.body.split("\n")[0].replace(/\|/g, "/").trim().slice(0, DICTATION_LIMITS.itemMaxLength);
      return hint ? `${i.title} | ${hint}` : i.title;
    })
    .join("\n");
}
