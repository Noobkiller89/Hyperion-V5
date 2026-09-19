export class TerminalScreenBuffer {
  private width: number;
  private height: number;
  private grid: string[][];
  private cursorX = 0;
  private cursorY = 0;

  constructor(width = 80, height = 24) {
    this.width = width;
    this.height = height;
    this.grid = Array.from({ length: height }, () => Array(width).fill(' '));
  }

  public clear(): void {
    this.grid = Array.from({ length: this.height }, () => Array(this.width).fill(' '));
    this.cursorX = 0;
    this.cursorY = 0;
  }

  public writeText(text: string): void {
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (char === '\r') {
        this.cursorX = 0;
      } else if (char === '\n') {
        this.cursorX = 0;
        this.cursorY++;
        if (this.cursorY >= this.height) {
          // Scroll up one row
          this.grid.shift();
          this.grid.push(Array(this.width).fill(' '));
          this.cursorY = this.height - 1;
        }
      } else if (char === '\b') {
        if (this.cursorX > 0) this.cursorX--;
      } else if (char >= ' ' && char <= '~') {
        if (this.cursorX < this.width && this.cursorY < this.height) {
          this.grid[this.cursorY][this.cursorX] = char;
          this.cursorX++;
          if (this.cursorX >= this.width) {
            this.cursorX = 0;
            this.cursorY++;
            if (this.cursorY >= this.height) {
              this.grid.shift();
              this.grid.push(Array(this.width).fill(' '));
              this.cursorY = this.height - 1;
            }
          }
        }
      }
    }
  }

  public renderScreen(): string {
    return this.grid.map((row) => row.join('').trimEnd()).join('\n').trimEnd();
  }

  public getDimensions(): { width: number; height: number; cursorX: number; cursorY: number } {
    return {
      width: this.width,
      height: this.height,
      cursorX: this.cursorX,
      cursorY: this.cursorY,
    };
  }
}
