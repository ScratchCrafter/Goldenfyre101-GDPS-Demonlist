import { store } from "../main.js";
import { embed, getFontColour } from "../util.js";
import { score } from "../score.js";
import { fetchEditors, fetchUpcomingList } from "../content.js";

import Spinner from "../components/Spinner.js";
import LevelAuthors from "../components/List/UpcomingLevelAuthors.js";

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
                <table class="list" v-if="list">
                    <tr v-for="([level, err], i) in list">
                        <td class="rank" :class="{ 'inactive': i + 1 > 75 }">
                            <p v-if="i + 1 <= 151" class="type-label-lg">#{{ i + 1 }}</p>
                            <p v-else class="type-label-lg">Legacy</p>
                        </td>
                       <td
                         class="level"
                         :class="{
                             'active': selected == i,
                             'error': !level,
                             'inactive': i + 1 > 75
                         }"
                        >
                            <button @click="selected = i">
                                <span class="type-label-lg">{{ level?.name || \`Error (\${err}.json)\` }}</span>
                            </button>
                        </td>
                    </tr>
                </table>
            </div>
            <div class="level-container">
                <div class="level" v-if="level">
                    <h1>{{ level.name }}</h1>
                    <LevelAuthors :author="level.author" :creators="level.creators" :verifier="level.verifier"></LevelAuthors>
                    <div v-if="level.packs?.length" class="packs">
                        <a
                            v-for="pack in level.packs"
                            class="pack type-label-sm"
                            :style="'background-color: ' + pack.colour + '; color: ' + getFontColour(pack.colour)"
                    :href="'/packs?pack=' + encodeURIComponent(pack.name)">
                            {{ pack.name }}
                        </a>
                    </div>
                    <iframe class="video" id="videoframe" :src="video" frameborder="0"></iframe>
                    <ul class="stats">
                        <li>
                            <div class="type-title-sm">Layout Progress</div>
                            <p>{{ level.layoutprogress }}</p>
                        </li>
                        <li>
                            <div class="type-title-sm">Deco Progress</div>
                            <p>{{ level.decoprogress }}</p>
                        </li>
                        <li>
                            <div class="type-title-sm">Verification Progress</div>
                            <p>{{ level.verifyingprogress }}</p>
                        </li>
                        <li>
                            <div class="type-title-sm">Projected Placement</div>
                            <p>{{ level.placement || 'None (0)' }}</p>
                        </li>
                    </ul>
                    <template v-if="level.progresses?.length">
                        <h2>Top Progresses</h2>
                        <table class="records" style="table-layout: auto;">
                            <tr v-for="progress in level.progresses" class="record">
                                <td class="percent" style="white-space: nowrap; width: 1%;">
                                    <p>{{ progressText(progress.percent) }}</p>
                                </td>
                                <td class="user">
                                    <a v-if="progress.link" :href="progress.link" target="_blank" class="type-label-lg">{{ progress.user }}</a>
                                    <p v-else class="type-label-lg">{{ progress.user }}</p>
                                </td>
                            </tr>
                        </table>
                    </template>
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
        roleIconMap,
        store
    }),
    computed: {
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
        this.list = await fetchUpcomingList();
        this.editors = await fetchEditors();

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
        embed,
        // "percent" can be one value (55) or several ([55, "44-95"]): shown as "55%, 44-95%"
        progressText(p) {
            return [].concat(p).map((x) => x + "%").join(", ");
        },
        score,
        getFontColour,
    },
};
