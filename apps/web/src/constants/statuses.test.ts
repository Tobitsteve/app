import { describe, it, expect } from "vitest";
import { PROJECT_STATUS_LABELS, TASK_STATUS_LABELS, TRANSACTION_STATUS_LABELS } from "./statuses";

describe("Status labels", () => {
  it("should have labels for all project statuses", () => {
    expect(PROJECT_STATUS_LABELS.draft).toBe("Brouillon");
    expect(PROJECT_STATUS_LABELS.active).toBe("Actif");
    expect(PROJECT_STATUS_LABELS.completed).toBe("Terminé");
  });

  it("should have labels for all task statuses", () => {
    expect(TASK_STATUS_LABELS.todo).toBe("À faire");
    expect(TASK_STATUS_LABELS.in_progress).toBe("En cours");
    expect(TASK_STATUS_LABELS.done).toBe("Terminé");
  });

  it("should have labels for all transaction statuses", () => {
    expect(TRANSACTION_STATUS_LABELS.brouillon).toBe("Brouillon");
    expect(TRANSACTION_STATUS_LABELS.approuve).toBe("Approuvé");
    expect(TRANSACTION_STATUS_LABELS.rejete).toBe("Rejeté");
  });
});