import { describe, expect, it } from "vitest";
import { InitialUppercasePipe } from "./initial-uppercase-pipe";

describe("InitialUppercasePipe", () => {
  const component = new InitialUppercasePipe();

  it("should uppercase first letter of sentence", () => {
    expect(component.transform("lundi 25 mars")).toBe("Lundi 25 mars");
  });
});
