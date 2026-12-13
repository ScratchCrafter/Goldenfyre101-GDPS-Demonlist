import { store } from "../main.js";
import { embed, getFontColour } from "../util.js";
import { score } from "../score.js";
import { fetchEditors, fetchList, fetchBenchmarks } from "../content.js";

import Spinner from "../components/Spinner.js";
import LevelAuthors from "../components/List/LevelAuthors.js";

const tagGroupOrder = [
    { name: "Length", tags: ["Medium", "Long", "XL", "XXL", "XXL+"] },
    { name: "Style", tags: ["≤1.9 Style", "≤1.6 Style"] },
    { name: "Game modes", tags: ["Cube", "Ship", "Ball", "UFO", "Wave", "Robot", "Spider", "Swing"] },
];

const roleIconMap = {
    owner: "crown",
    admin: "user-gear",
    helper: "user-shield",
    dev: "code",
    trial: "user-lock",
};

export default {
    components: { Spinner, LevelAuthors },
    template: `
        <main v-if="loading">
            <Spinner></Spinner>
        </main>
        <main v-else class="page-list">
            <div class="list-container">
                <button class="tag-picker-toggle" @click="showTags = !showTags">
                    <span class="type-label-lg">{{ showTags ? "Hide tags" : "Tags" }}</span>
                </button>
                <div v-if="showTags" class="tag-picker">
                    <div v-for="group in tagGroups" class="tag-group">
                        <p class="type-label-sm">{{ group.name }}</p>
                        <div class="packs tags">
                            <button
                                v-for="tag in group.tags"
                                class="pack level-tag"
                                :class="{ active: tagFilter === tag.name }"
                                @click="tagFilter = tag.name; showTags = false">
                                {{ tag.name }} <span class="tag-count">{{ tag.count }}</span>
                            </button>
                        </div>
                    </div>
                </div>
                <button v-if="tagFilter" class="tag-filter" @click="tagFilter = null">
                    <span class="type-label-lg">Showing: {{ tagFilter }}</span>
                </button>
                <table class="list" v-if="list">
                    <template v-for="([level, err], i) in list">
                    <tr v-if="!tagFilter || level?.tags?.includes(tagFilter)">
                        <td class="rank" :class="{ 'inactive': i + 1 > 100 }">
                            <p v-if="i + 1 <= 151" class="type-label-lg">#{{ i + 1 }}</p>
                            <p v-else class="type-label-lg">Legacy</p>
                        </td>
                       <td
                         class="level"
                         :class="{
                             'active': selected == i,
                             'error': !level,
                             'inactive': i + 1 > 100
                         }"
                        >
                            <button @click="selected = i">
                                <span class="type-label-lg">{{ level?.name || \`Error (\${err}.json)\` }}</span>
                            </button>
                        </td>
                    </tr>
                    <tr v-if="!tagFilter" v-for="bench in benchmarksAfter(level?.path)" class="benchmark">
                        <td class="rank"><p class="type-label-lg">-</p></td>
                        <td class="level" title="benchmark">
                            <span class="type-label-lg">{{ bench.name }}</span>
                        </td>
                    </tr>
                    </template>
                </table>
            </div>
            <div class="level-container">
                <div class="level" v-if="level">
                    <h1>{{ level.name }}</h1>
                    <LevelAuthors :author="level.author" :creators="level.creators" :verifier="level.verifier"></LevelAuthors>
                    <div v-if="level.tags?.length || level.packs?.length" class="tag-rows">
                    <div v-if="level.tags?.length" class="packs tags">
                        <button
                            v-for="tag in level.tags"
                            class="pack level-tag"
                            :class="{ active: tagFilter === tag }"
                            @click="tagFilter = tag">
                            {{ tag }}
                        </button>
                    </div>
                    <div v-if="level.packs?.length" class="packs">
                        <a
                            v-for="pack in level.packs"
                            class="pack type-label-sm"
                            :style="'background-color: ' + pack.colour + '; color: ' + getFontColour(pack.colour)"
                    :href="'/packs?pack=' + encodeURIComponent(pack.name)">
                            {{ pack.name }}
                        </a>
                    </div>
                    </div>
                    <iframe class="video" id="videoframe" :src="video" frameborder="0"></iframe>
                    <ul class="stats">
                        <li>
                            <div class="type-title-sm">Points when completed</div>
                            <p>{{ score(selected + 1, 100, level.percentToQualify) }}</p>
                        </li>
                        <li>
                            <div class="type-title-sm">ID</div>
                            <p>{{ level.id }}</p>
                        </li>
                        <li>
                            <div class="type-title-sm">Difficulty</div>
                            <p>{{ level.enjoyment || 'None (0)' }}</p>
                        </li>
                    </ul>
                    <h2>Records</h2>
                    <p v-if="selected + 1 <= 75"><strong>{{ level.percentToQualify }}%</strong> or better to qualify</p>
                    <p v-else-if="selected +1 <= 150"><strong>100%</strong> or better to qualify</p>
                    <p v-else>This level does not accept new records.</p>
                    <table class="records">
                        <tr v-for="record in level.records" class="record">
                            <td class="percent">
                                <p>{{ record.percent }}%</p>
                            </td>
                            <td class="user">
                                <a :href="record.link" target="_blank" class="type-label-lg">{{ record.user }}</a>
                            </td>
                            <td class="mobile">
                                <img v-if="record.mobile" :src="\`/assets/phone-landscape\${store.dark ? '-dark' : ''}.svg\`" alt="Mobile">
                            </td>
                            <td class="hz">
                                <p></p>
                            </td>
                        </tr>
                    </table>
                </div>
                <div v-else class="level" style="height: 100%; justify-content: center; align-items: center;">
                    <p>(Error please contact Staff</p>
                </div>
            </div>
            <div class="meta-container">
                <div class="meta">
                    <div class="errors" v-show="errors.length > 0">
                        <p class="error" v-for="error of errors">{{ error }}</p>
                    </div>
                    <div class="og">
                        <p class="type-label-md">Website layout made by <a href="https://tsl.pages.dev/" target="_blank">TheShittyList</a></p>
                    </div>
                    <template v-if="editors">
                        <h3>List Editors</h3>
                        <ol class="editors">
                            <li v-for="editor in editors">
                                <img :src="\`/assets/\${roleIconMap[editor.role]}\${store.dark ? '-dark' : ''}.svg\`" :alt="editor.role">
                                <a v-if="editor.link" class="type-label-lg link" target="_blank" :href="editor.link">{{ editor.name }}</a>
                                <p v-else>{{ editor.name }}</p>
                            </li>
                        </ol>
                    </template>
                    <h3>Submission Requirements</h3>
                    <p>
                        Your level <strong>must</strong> be longer than 30 seconds.
                    </p>
                    <p>
                        Your Level must be harder than the level at the lowest spot on the list.
                    </p>
                    <p>
                        No inappropriate levels, as this includes NSFW levels/videos.
                    </p>
                    <p>
                       Your Level must be a rated demon in the Goldenfyre101 GDPS (If it is unrated it will be removed)
                    </p>
                    <p>
                        Insane and Extreme demons must include a youtube video of the verification including a cheat indicator, shows the end screen, shows the entirety of the level, includes clicks, is done on the original copy, and ofc is done without the use of cheats.
                    </p>
                    <p>
                        Secret ways are <strong>absolutely</strong> prohibited.
                    </p>
                    <p>
                        Noclip is allowed as long as you have 0 deaths or 100% Accuracy.
                    </p>
                    <p>
                        Clicks must be heard. Click Sounds aren't allowed.
                    </p>
                </div>
            </div>
        </main>
    `,
    data: () => ({
        list: [],
        editors: [],
        loading: true,
        selected: 0,
        errors: [],
        benchmarks: [],
        tagFilter: null,
        showTags: false,
        roleIconMap,
        store
    }),
    computed: {
        tagGroups() {
            const counts = {};
            for (const [level] of this.list) {
                for (const tag of level?.tags || []) {
                    counts[tag] = (counts[tag] || 0) + 1;
                }
            }
            const grouped = new Set(tagGroupOrder.flatMap((g) => g.tags));
            const groups = tagGroupOrder.map((g) => ({
                name: g.name,
                tags: g.tags.filter((t) => counts[t]).map((t) => ({ name: t, count: counts[t] })),
            }));
            const gameplay = Object.keys(counts)
                .filter((t) => !grouped.has(t))
                .sort((a, b) => counts[b] - counts[a])
                .map((t) => ({ name: t, count: counts[t] }));
            groups.splice(2, 0, { name: "Gameplay", tags: gameplay });
            return groups.filter((g) => g.tags.length);
        },
        level() {
            return this.list[this.selected][0];
        },
        video() {
            if (!this.level.showcase) {
                return embed(this.level.verification);
            }

            return embed(
                this.toggledShowcase
                    ? this.level.showcase
                    : this.level.verification
            );
        },
    },
    async mounted() {
        // Hide loading spinner
        this.list = await fetchList();
        this.editors = await fetchEditors();
        this.benchmarks = await fetchBenchmarks();

        // Error handling
        if (!this.list) {
            this.errors = [
                "Failed to load list. Retry in a few minutes or notify list staff.",
            ];
        } else {
            this.errors.push(
                ...this.list
                    .filter(([_, err]) => err)
                    .map(([_, err]) => {
                        return `Failed to load level. (${err}.json)`;
                    })
            );
            if (!this.editors) {
                this.errors.push("Failed to load list editors.");
            }
        }

        this.loading = false;
    },
    methods: {
        benchmarksAfter(path) {
            return path ? this.benchmarks.filter((b) => b.after === path) : [];
        },
        embed,
        score,
        getFontColour,
    },
};
