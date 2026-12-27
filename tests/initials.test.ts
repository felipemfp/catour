import { expect, it } from "vitest";
import { Initials } from "../src/ui/initials";

const typed = (keys: string, start = "") => {
  const initials = new Initials(start);
  for (const key of keys) key === "<" ? initials.erase() : initials.add(key);
  return initials;
};

it.each([
  ["cat", "CAT"],
  ["CATS", "CAT"],
  ["ca1 é-t", "CAT"],
  ["cat<<x", "CX"],
  ["<<", ""],
])("typing %s gives %s", (keys, value) => expect(typed(keys).value).toBe(value));

it("is complete with exactly three letters", () => {
  expect(typed("ca").complete).toBe(false);
  expect(typed("cat").complete).toBe(true);
});

it("offers the last initials, and typing replaces them", () => {
  expect(typed("", "CAT").complete).toBe(true);
  expect(typed("z", "CAT").value).toBe("Z");
  expect(typed("<", "CAT").value).toBe("CA");
});

it("ignores saved initials that are not valid", () => expect(typed("", "<b>").value).toBe(""));
