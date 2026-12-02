import { describe, expect, it } from "vitest";
import { canCancel, simulateStatus } from "./orderSim";

const placed = new Date("2026-11-25T10:00:00Z");
const at = (s: number) => new Date(placed.getTime() + s * 1000);

describe("simulateStatus", () => {
  it("walks through the stages over time", () => {
    expect(simulateStatus(placed, at(0), 30).status).toBe("placed");
    expect(simulateStatus(placed, at(31), 30).status).toBe("confirmed");
    expect(simulateStatus(placed, at(95), 30).status).toBe("out_for_delivery");
    expect(simulateStatus(placed, at(999), 30).status).toBe("delivered");
  });
  it("stops polling once delivered", () => {
    expect(simulateStatus(placed, at(10), 30).refreshAfterMs).toBe(10_000);
    expect(simulateStatus(placed, at(999), 30).refreshAfterMs).toBeNull();
  });
});

describe("canCancel", () => {
  it("allows cancelling only before packing", () => {
    expect(canCancel("confirmed")).toBe(true);
    expect(canCancel("packing")).toBe(false);
  });
});
