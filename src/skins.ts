// Buns you can bake by climbing higher. `at` is the best height (m) that unlocks each one.
export interface Skin { id: string; name: string; at: number; body: string; shade: string; cheek: string; top: string }
export const SKINS: Skin[] = [
  { id: 'plain', name: 'Steamy Bun', at: 0, body: '#fffaf0', shade: '#ead9c4', cheek: '#ffb3c1', top: '#f3e3cf' },
  { id: 'matcha', name: 'Matcha Bun', at: 150, body: '#d6efb9', shade: '#a9cf86', cheek: '#ff9fb4', top: '#bfe09c' },
  { id: 'berry', name: 'Berry Bun', at: 350, body: '#ffd3e4', shade: '#f2a1c1', cheek: '#ff6f9c', top: '#ffb8d3' },
  { id: 'choco', name: 'Cocoa Bun', at: 600, body: '#b98363', shade: '#8d5c42', cheek: '#ff9f9f', top: '#a06c4f' },
  { id: 'taro', name: 'Taro Bun', at: 900, body: '#d9c7ff', shade: '#ad93ea', cheek: '#ff9fd2', top: '#c4adf7' },
  { id: 'gold', name: 'Golden Bun', at: 1200, body: '#ffe27a', shade: '#e9b53c', cheek: '#ff9f7a', top: '#ffd04d' },
];
