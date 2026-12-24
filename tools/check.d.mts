export const MAX_LINES: number;
export const MAX_GUIDE: number;
export const RULES: Record<'size' | 'guide' | 'layers' | 'pure' | 'local' | 'emoji' | 'credits', (root: string) => string[]>;
export function badMessage(text: string): boolean;
export function commits(root: string): string[];
