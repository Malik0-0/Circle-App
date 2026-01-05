export function deterministicDisplayName(id: number, username: string) {
    const seedStr = `${id}:${username}`;
    let h = 2166136261 >>> 0;
    for (let i = 0; i < seedStr.length; i++) {
        h ^= seedStr.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
    }
    const val = (h % 900000) + 100000;
    return `${username}#${val}`;
}