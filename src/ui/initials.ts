const LENGTH = 3;

/** Three letters, typed or tapped. */
export class Initials {
  value: string;
  /** Still the suggestion from last time, which the first new letter replaces. */
  private suggested: boolean;

  constructor(last = "") {
    this.value = /^[A-Z]{3}$/.test(last) ? last : "";
    this.suggested = this.value !== "";
  }

  get complete(): boolean {
    return this.value.length === LENGTH;
  }

  add(key: string): void {
    if (!/^[a-z]$/i.test(key)) return;
    if (this.suggested) this.value = "";
    this.suggested = false;
    if (!this.complete) this.value += key.toUpperCase();
  }

  erase(): void {
    this.suggested = false;
    this.value = this.value.slice(0, -1);
  }
}
