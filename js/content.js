import { round, score } from './score.js';
import { assignRoles } from './roles.js';

/**
 * Path to directory containing `_list.json` and all levels
 */
const dir = '/data';

export async function fetchList() {
    const packs = await fetchPacks();

    const levelToPacks = {};

    if (packs) {
        packs.forEach(pack => {
            (pack.levels ?? []).forEach(levelId => {
                (levelToPacks[levelId] ??= []).push({
                    name: pack.name,
                    colour: pack.colour,
                });
            });
        });
    }
    const listResult = await fetch(`${dir}/_list.json`);
    try {
        const list = await listResult.json();
        return await Promise.all(
            list.map(async (path, rank) => {
                const levelResult = await fetch(`${dir}/${path}.json`);
                try {
                    const level = await levelResult.json();
                    return [
                        {
                            ...level,
                            path,
                            packs: levelToPacks[path] ?? [],
                            records: (level.records ?? []).sort(
                                (a, b) => b.percent - a.percent,
                            ),
                        },
                        null,
                    ];
                } catch {
                    console.error(`Failed to load level #${rank + 1} ${path}.`);
                    return [null, path];
                }
            }),
        );
    } catch {
        console.error(`Failed to load list.`);
        return null;
    }
}

export async function fetchUpcomingList() {
    const listResult = await fetch(`${dir}/_upcominglist.json`);
    try {
        const list = await listResult.json();
        return await Promise.all(
            list.map(async (path, rank) => {
                const levelResult = await fetch(`${dir}/${path}.json`);
                try {
                    const level = await levelResult.json();
                    return [
                        {
                            ...level,
                            path,
                            records: level.records.sort(
                                (a, b) => b.percent - a.percent,
                            ),
                        },
                        null,
                    ];
                } catch {
                    console.error(`Failed to load level #${rank + 1} ${path}.`);
                    return [null, path];
                }
            }),
        );
    } catch {
        console.error(`Failed to load list.`);
        return null;
    }
}

export async function fetchEditors() {
    try {
        const editorsResults = await fetch(`${dir}/_editors.json`);
        const editors = await editorsResults.json();
        return editors;
    } catch {
        return null;
    }
}

export async function fetchLeaderboard() {
    const list = await fetchList();

    const scoreMap = {};
    const errs = [];
    const firstVictors = {};
    list.forEach(([level, err], rank) => {
        if (err) {
            errs.push(err);
            return;
        }

        // Verification
        const verifier = Object.keys(scoreMap).find(
            (u) => u.toLowerCase() === level.verifier.toLowerCase(),
        ) || level.verifier;
        scoreMap[verifier] ??= {
            verified: [],
            completed: [],
            progressed: [],
        };
        const { verified } = scoreMap[verifier];
        verified.push({
            rank: rank + 1,
            level: level.name,
            score: score(rank + 1, 100, level.percentToQualify),
            link: level.verification,
            levelPath: level.path,
            difficulty: level.enjoyment,
        });

        // first victor = first 100% that isn't the verifier
        const firstVictor = level.records.find(
            (r) => r.percent === 100 &&
                r.user.toLowerCase() !== level.verifier.toLowerCase(),
        );
        if (firstVictor) {
            const key = firstVictor.user.toLowerCase();
            firstVictors[key] = (firstVictors[key] ?? 0) + 1;
        }

        // Records
        level.records.forEach((record) => {
            const user = Object.keys(scoreMap).find(
                (u) => u.toLowerCase() === record.user.toLowerCase(),
            ) || record.user;
            scoreMap[user] ??= {
                verified: [],
                completed: [],
                progressed: [],
            };
            const { completed, progressed } = scoreMap[user];
            if (record.percent === 100) {
                completed.push({
                    rank: rank + 1,
                    level: level.name,
                    score: score(rank + 1, 100, level.percentToQualify),
                    link: record.link,
                    levelPath: level.path,
                    difficulty: level.enjoyment,
                });
                return;
            }

            progressed.push({
                rank: rank + 1,
                level: level.name,
                percent: record.percent,
                score: score(rank + 1, record.percent, level.percentToQualify),
                link: record.link,
            });
        });
    });

    // Wrap in extra Object containing the user and total score
    const res = Object.entries(scoreMap).map(([user, scores]) => {
        const { verified, completed, progressed } = scores;
        const total = [verified, completed, progressed]
            .flat()
            .reduce((prev, cur) => prev + cur.score, 0);

        return {
            user,
            total: round(total),
            packs: [],
            nearPacks: [],
            ...scores,
        };
    });
    /* ================= PACK COMPLETION ================= */

const packs = await fetchPacks();

if (packs) {
    res.forEach(player => {
const completedIds = new Set([
    ...player.completed
        .map(level => level.levelPath)
        .filter(Boolean),

    ...player.verified
        .map(level => level.levelPath)
        .filter(Boolean),
]);
        player.packs = packs.filter(pack => {
            const levels = pack.levels ?? [];

            if (levels.length === 0) return false;

            return levels.every(levelId =>
                completedIds.has(levelId)
            );
        });

        player.nearPacks = packs
            .map(pack => {
                const levels = pack.levels ?? [];
                const done = levels.filter(l => completedIds.has(l)).length;
                return { ...pack, done, total: levels.length };
            })
            .filter(p => p.total >= 2 && p.done === p.total - 1);
    });
}

    res.forEach(player => {
        player.packBonus = player.packs.reduce((sum, pack) => sum + (pack.reward ?? 0), 0);
        player.total = round(player.total + player.packBonus);
    });

/* =================================================== */

    // Sort by total score
    res.sort((a, b) => b.total - a.total);

    const editors = await fetchEditors();
    const top1 = list.find(([level]) => level)?.[0];
    assignRoles(res, firstVictors, editors, top1?.path);

    return [res, errs];
}
export async function fetchPacks() {
    try {
        const packs = await fetch(`${dir}/_packlist.json`).then(r => r.json());
        return packs.map(pack => ({ ...pack, reward: pack.points ?? 0 }));
    } catch {
        return null;
    }
}

export async function fetchPackLevels(packName) {
    try {
        const packs = await fetchPacks();

        if (!packs) return null;

        const pack = packs.find(p => p.name === packName);

        if (!pack) return null;

        return await Promise.all(
            pack.levels.map(async (path, idx) => {
                try {
                    const levelRes = await fetch(`${dir}/${path}.json`);
                    const level = await levelRes.json();

                    return [{
                        level: {
                            ...level,
                            path,
                            records: (level.records ?? [])
                                .sort((a, b) => b.percent - a.percent)
                        }
                    }, null];

                } catch {
                    console.error(
                        `Failed to load pack level #${idx + 1}: ${path}.json`
                    );

                    return [null, path];
                }
            })
        );

    } catch {
        return null;
    }
}

export async function fetchBenchmarks() {
    try {
        const benchmarksResult = await fetch(`${dir}/_benchmarks.json`);
        return await benchmarksResult.json();
    } catch {
        return [];
    }
}
