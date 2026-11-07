"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.HowLongToBeatParser = exports.HowLongToBeatEntry = exports.HowLongToBeatService = void 0;
const cheerio = __importStar(require("cheerio"));
const date_fns_1 = require("date-fns");
const hltbsearch_1 = require("./hltbsearch");
class HowLongToBeatService {
    hltb = new hltbsearch_1.HltbSearch();
    constructor() { }
    /**
     * Get HowLongToBeatEntry from game id, by fetching the detail page like https://howlongtobeat.com/game.php?id=6974 and parsing it.
     * @param gameId the hltb internal gameid
     * @return Promise<HowLongToBeatEntry> the promise that, when fullfilled, returns the game
     */
    async detail(gameId) {
        const controller = new AbortController();
        const signal = controller.signal;
        const timeoutSignal = setTimeout(() => {
            controller.abort();
        }, 10000);
        let detailPage = await this.hltb.detailHtml(gameId, signal);
        clearTimeout(timeoutSignal);
        let entry = HowLongToBeatParser.parseDetails(detailPage, gameId);
        return entry;
    }
}
exports.HowLongToBeatService = HowLongToBeatService;
/**
 * Encapsulates details of a game
 */
class HowLongToBeatEntry {
    id;
    title;
    description;
    imageUrl;
    platforms;
    genres;
    developers;
    publishers;
    releaseDate;
    timeLabels;
    gameplayMain;
    gameplayMainExtra;
    gameplayCompletionist;
    gameplayAllStyles;
    additionalContent;
    mainGame;
    gameplayCoOp;
    gameplayCompetitive;
    constructor(id, title, description, imageUrl, platforms, genres, developers, publishers, releaseDate, timeLabels, gameplayMain, gameplayMainExtra, gameplayCompletionist, gameplayAllStyles, additionalContent, mainGame, gameplayCoOp, gameplayCompetitive) {
        this.id = id;
        this.title = title;
        this.description = description;
        this.imageUrl = imageUrl;
        this.platforms = platforms;
        this.genres = genres;
        this.developers = developers;
        this.publishers = publishers;
        this.releaseDate = releaseDate;
        this.timeLabels = timeLabels;
        this.gameplayMain = gameplayMain;
        this.gameplayMainExtra = gameplayMainExtra;
        this.gameplayCompletionist = gameplayCompletionist;
        this.gameplayAllStyles = gameplayAllStyles;
        this.additionalContent = additionalContent;
        this.mainGame = mainGame;
        this.gameplayCoOp = gameplayCoOp;
        this.gameplayCompetitive = gameplayCompetitive;
    }
}
exports.HowLongToBeatEntry = HowLongToBeatEntry;
/**
 * Internal helper class to parse html and create a HowLongToBeatEntry
 */
class HowLongToBeatParser {
    static excludedFields = [];
    static useHtmlParser = false;
    /**
     * Switches between the default __NEXT_DATA__ JSON parser (false)
     * and the CSS selector based html parser (true).
     */
    static setHtmlParser(enabled) {
        this.useHtmlParser = enabled;
    }
    /**
     * Parses the detail page into a HowLongToBeatEntry.
     * Uses the embedded __NEXT_DATA__ JSON by default, or the html selectors if enabled with setHtmlParser.
     * @param html the html taken directly from the response of the hltb detail page
     * @param id the hltb internal id
     * @return HowLongToBeatEntry representing the page
     */
    static parseDetails(html, id) {
        return this.useHtmlParser
            ? HowLongToBeatParser.parseHtml(html, id)
            : HowLongToBeatParser.parseNextData(html, id);
    }
    /**
     * Parses the passed html to generate an HowLongToBeatyEntry.
     * All the dirty DOM parsing and element traversing is done here.
     * @param html the html as basis for the parsing. taking directly from the response of the hltb detail page
     * @param id the hltb internal id
     * @return HowLongToBeatEntry representing the page
     */
    static parseHtml(html, id) {
        const $ = cheerio.load(html);
        const liElements = $("div[class*=_game_times] li");
        const gameName = $('div[class*="_profile_header"][class~="shadow_text"]')
            .first()
            .text()
            .trim();
        const gameDescription = !this.excludedFields.includes("description")
            ? $('div[class*="_profile_info"][class*="_large"]')
                .first()
                .text()
                .replace(/\s*\.\.\.Read More\s*/i, " ")
                .trim()
            : undefined;
        const imageUrl = !this.excludedFields.includes("image-url")
            ? $('div[class*="_game_image"][class~="desktop_hide"]')
                .first()
                .find("img")
                .attr("src")
                ?.trim() ?? ""
            : undefined;
        let timeLabels; // = new Array<string[]>();
        let gameplayMain; // = 0;
        let gameplayMainExtra; // = 0;
        let gameplayComplete; // = 0;
        let gameplayAllStyles; // = 0;
        let platforms = !HowLongToBeatParser.excludedFields.includes("platforms")
            ? []
            : undefined;
        let genres = !HowLongToBeatParser.excludedFields.includes("genres") ? [] : undefined;
        let developers = !HowLongToBeatParser.excludedFields.includes("developers")
            ? []
            : undefined;
        let publishers = !HowLongToBeatParser.excludedFields.includes("publishers")
            ? []
            : undefined;
        let firstRelease;
        let releases = [];
        // Parses platforms, genres, developers, publishers and release years
        $('div[class*="_profile_info"]').each(function () {
            const el = $(this);
            if (!HowLongToBeatParser.excludedFields.includes("platforms")) {
                const res = HowLongToBeatParser.extractListField(el, [
                    "Platform",
                    "Platforms"
                ]);
                if (res) {
                    platforms = res;
                    return;
                }
            }
            if (!HowLongToBeatParser.excludedFields.includes("genres")) {
                const res = HowLongToBeatParser.extractListField(el, [
                    "Genre",
                    "Genres"
                ]);
                if (res) {
                    genres = res;
                    return;
                }
            }
            if (!HowLongToBeatParser.excludedFields.includes("developers")) {
                const res = HowLongToBeatParser.extractListField(el, [
                    "Developer",
                    "Developers"
                ]);
                if (res) {
                    developers = res;
                    return;
                }
            }
            if (!HowLongToBeatParser.excludedFields.includes("publishers")) {
                const res = HowLongToBeatParser.extractListField(el, [
                    "Publisher",
                    "Publishers"
                ]);
                if (res) {
                    publishers = res;
                    return;
                }
            }
            if (!HowLongToBeatParser.excludedFields.includes("release-date")) {
                // Release blocks look like <strong>North America:</strong><br>April 18th, 2011
                const regionLabel = el.children("strong").first().text().trim().replace(/:$/, "");
                if (["North America", "Europe", "Asia", "Japan", "Worldwide"].includes(regionLabel)) {
                    const value = el
                        .clone()
                        .children("strong, br")
                        .remove()
                        .end()
                        .text()
                        .replace(/\n/g, "")
                        .trim();
                    if (value)
                        releases.push(value);
                }
                if (releases.length) {
                    firstRelease = HowLongToBeatParser.findFirstRelease(releases);
                }
            }
        });
        if (genres !== undefined) {
            genres = HowLongToBeatParser.formatGenres(genres);
        }
        // Parses times
        if (!HowLongToBeatParser.excludedFields.includes("time")) {
            timeLabels = [];
            // Match both old <li> and new GameStats blocks
            const timeBlocks = $('li, div[class*="_stat"][class*="time_"], div[class*="_primary"][class*="time_"]');
            timeBlocks.each(function () {
                const label = $(this).find("h4").first().text().trim();
                const rawTime = $(this).find("h5").first().text().trim();
                if (!label || !rawTime)
                    return;
                const time = HowLongToBeatParser.parseTime(rawTime);
                if (!HowLongToBeatParser.excludedFields.includes("time-main") &&
                    ["Main Story", "Single-Player", "Solo"].some(l => label.startsWith(l))) {
                    gameplayMain = time;
                    timeLabels.push(["gameplayMain", label]);
                    return;
                }
                if (!HowLongToBeatParser.excludedFields.includes("time-extra") &&
                    ["Main + Sides", "Co-Op"].some(l => label.startsWith(l))) {
                    gameplayMainExtra = time;
                    timeLabels.push(["gameplayMainExtra", label]);
                    return;
                }
                if (!HowLongToBeatParser.excludedFields.includes("time-completionist") &&
                    ["Completionist", "Vs."].some(l => label.startsWith(l))) {
                    gameplayComplete = time;
                    timeLabels.push(["gameplayComplete", label]);
                    return;
                }
                if (!HowLongToBeatParser.excludedFields.includes("time-all-styles") &&
                    (label.startsWith("All Styles") ||
                        label === "HowLongToBeat")) {
                    gameplayAllStyles = time;
                    timeLabels.push(["gameplayAllStyles", label]);
                }
            });
        }
        // Parses co-op / competitive times from the "Multi-Player" table
        let gameplayCoOp;
        let gameplayCompetitive;
        if (!HowLongToBeatParser.excludedFields.includes("time")) {
            const mp = HowLongToBeatParser.parseMultiPlayerTimes($);
            if (!HowLongToBeatParser.excludedFields.includes("time-coop") && mp.coOp) {
                gameplayCoOp = mp.coOp;
                timeLabels.push(["gameplayCoOp", "Co-Op"]);
            }
            if (!HowLongToBeatParser.excludedFields.includes("time-competitive") &&
                mp.competitive) {
                gameplayCompetitive = mp.competitive;
                timeLabels.push(["gameplayCompetitive", "Competitive"]);
            }
        }
        // Parses DLCs (or main game if a DLC is being scraped)
        const { additionalContent, mainGame } = HowLongToBeatParser.parseRelatedGames($);
        return new HowLongToBeatEntry(id, gameName, gameDescription, imageUrl, platforms, genres, developers, publishers, firstRelease, timeLabels, gameplayMain, gameplayMainExtra, gameplayComplete, gameplayAllStyles, additionalContent, mainGame, gameplayCoOp, gameplayCompetitive);
    }
    /**
     * Parses DLCs (or the main game if a DLC is being scraped) from the html tables.
     * Shared by the html and __NEXT_DATA__ parsers.
     */
    static parseRelatedGames($) {
        const additionalContent = [];
        let mainGame;
        $("tbody.spreadsheet").each(function () {
            const table = $(this).closest("table");
            const tableHead = table.children().first();
            const tableHeadRow = tableHead.children().first();
            const tableTitle = tableHeadRow.children().first();
            if (!HowLongToBeatParser.excludedFields.includes("dlc") &&
                tableTitle.text().trim().includes("Additional Content")) {
                $(this)
                    .find("a")
                    .each(function () {
                    additionalContent.push($(this).text().trim());
                });
            }
            else if (tableTitle.text().trim().includes("Main Game")) {
                mainGame = $(this).find("a").first().text().trim();
            }
        });
        return { additionalContent, mainGame };
    }
    /**
     * Parses the JSON embedded in the page's <script id="__NEXT_DATA__"> tag.
     * Independent of CSS class names, so it survives markup changes.
     * Times in the JSON are seconds, rounded here to the nearest half hour
     * like the html parser's output. Co-op/competitive times come from the html Multi-Player table.
     */
    static parseNextData(html, id) {
        const $ = cheerio.load(html);
        const raw = $("script#__NEXT_DATA__").first().html();
        if (!raw)
            throw new Error("__NEXT_DATA__ script tag not found");
        const pageData = JSON.parse(raw)?.props?.pageProps?.game?.data;
        const game = pageData?.game?.[0];
        if (!game)
            throw new Error("game data not found in __NEXT_DATA__");
        const ex = HowLongToBeatParser.excludedFields;
        const list = (value) => (value ?? "")
            .split(",")
            .map((v) => v.trim())
            .filter(Boolean);
        const hours = (seconds) => {
            if (!seconds)
                return 0;
            if (seconds < 3600)
                return 1; // html parser treats minutes as 1 hour
            return Math.round(seconds / 1800) / 2;
        };
        const platforms = !ex.includes("platforms")
            ? list(game.profile_platform)
            : undefined;
        const genres = !ex.includes("genres")
            ? HowLongToBeatParser.formatGenres(list(game.profile_genre))
            : undefined;
        const developers = !ex.includes("developers")
            ? list(game.profile_dev)
            : undefined;
        const publishers = !ex.includes("publishers")
            ? list(game.profile_pub)
            : undefined;
        let firstRelease;
        if (!ex.includes("release-date")) {
            const dates = [
                game.release_world,
                game.release_na,
                game.release_eu,
                game.release_jp,
            ]
                .filter((d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d))
                .filter((d) => !d.startsWith("0000"))
                .sort();
            firstRelease = dates[0];
        }
        let timeLabels;
        let gameplayMain;
        let gameplayMainExtra;
        let gameplayComplete;
        let gameplayAllStyles;
        if (!ex.includes("time")) {
            timeLabels = [];
            const times = [
                ["time-all-styles", "gameplayAllStyles", "HowLongToBeat", game.comp_all],
                ["time-main", "gameplayMain", "Main Story", game.comp_main],
                ["time-extra", "gameplayMainExtra", "Main + Sides", game.comp_plus],
                ["time-completionist", "gameplayComplete", "Completionist", game.comp_100],
            ];
            for (const [field, key, label, seconds] of times) {
                if (ex.includes(field) || !seconds)
                    continue;
                const value = hours(seconds);
                timeLabels.push([key, label]);
                if (key === "gameplayAllStyles")
                    gameplayAllStyles = value;
                else if (key === "gameplayMain")
                    gameplayMain = value;
                else if (key === "gameplayMainExtra")
                    gameplayMainExtra = value;
                else
                    gameplayComplete = value;
            }
        }
        // Co-op / competitive times are only available in the html "Multi-Player" table
        let gameplayCoOp;
        let gameplayCompetitive;
        if (!ex.includes("time")) {
            const mp = HowLongToBeatParser.parseMultiPlayerTimes($);
            if (!ex.includes("time-coop") && mp.coOp) {
                gameplayCoOp = mp.coOp;
                timeLabels.push(["gameplayCoOp", "Co-Op"]);
            }
            if (!ex.includes("time-competitive") && mp.competitive) {
                gameplayCompetitive = mp.competitive;
                timeLabels.push(["gameplayCompetitive", "Competitive"]);
            }
        }
        // Relationships: the parent game of a DLC, or DLCs/mods of a game
        const additionalContent = [];
        let mainGame;
        const relationships = pageData.relationships ?? [];
        for (const rel of relationships) {
            if (rel.game_type === "game") {
                mainGame = rel.game_name;
            }
            else if (!ex.includes("dlc")) {
                additionalContent.push(rel.game_name);
            }
        }
        return new HowLongToBeatEntry(id, game.game_name, !ex.includes("description") ? (game.profile_summary ?? "").replace(/\r\n?/g, "\n").trim() : undefined, !ex.includes("image-url") && game.game_image
            ? `${hltbsearch_1.HltbSearch.IMAGE_URL}${game.game_image}?width=760`
            : undefined, platforms, genres, developers, publishers, firstRelease, timeLabels, gameplayMain, gameplayMainExtra, gameplayComplete, gameplayAllStyles, additionalContent, mainGame, gameplayCoOp, gameplayCompetitive);
    }
    /**
     * Reads the "Multi-Player" table (Co-Op / Competitive rows) and returns
     * the Average column in hours. Values are 0 when the row is missing or unknown.
     */
    static parseMultiPlayerTimes($) {
        const result = { coOp: 0, competitive: 0 };
        $("table").each(function () {
            const head = $(this).find("thead").first().text().trim();
            if (!head.startsWith("Multi-Player"))
                return;
            $(this)
                .find("tbody tr")
                .each(function () {
                const cells = $(this).children();
                const label = cells.eq(0).text().trim();
                const average = cells.eq(2).text().trim();
                if (!average)
                    return;
                if (label === "Co-Op") {
                    result.coOp = HowLongToBeatParser.parseTime(average);
                }
                else if (label === "Competitive") {
                    result.competitive = HowLongToBeatParser.parseTime(average);
                }
            });
        });
        return result;
    }
    static excludeFields(fields) {
        this.excludedFields = fields;
    }
    static includeFields(fields) {
        const allFields = [
            "description",
            "image-url",
            "platforms",
            "genres",
            "developers",
            "publishers",
            "release-date",
            "time",
            "time-main",
            "time-extra",
            "time-completionist",
            "time-all-styles",
            "time-coop",
            "time-competitive",
            "dlc",
        ];
        allFields.forEach((field) => {
            if (!fields.includes(field)) {
                this.excludedFields.push(field);
            }
        });
    }
    static extractListField(el, labels) {
        const label = el.children("strong").first().text().trim();
        if (!labels.includes(label.replace(/:$/, "")))
            return null;
        const value = el
            .clone()
            .children("strong, br")
            .remove()
            .end()
            .text()
            .replace(/\n/g, "")
            .trim();
        return value
            .split(/[,]/)
            .map((v) => v.trim())
            .filter(Boolean);
    }
    // Replaces some genres with more appropriate values (for me at least)
    // It also prevents the duplication of the genre 'Side scrolling' and different values for RPG games
    static formatGenres(genres) {
        let formattedGenres = [];
        formattedGenres = genres.map((genre) => {
            if (genre.toLowerCase() === "platform") {
                return "Platformer";
            }
            else if (genre.toLowerCase() === "side" ||
                genre.toLowerCase() === "scrolling") {
                return "Side scrolling";
            }
            else if (genre.toLowerCase() === "role-playing" ||
                genre.toLowerCase() === "role playing") {
                return "RPG";
            }
            return genre;
        });
        // Removes duplicates and returns the arrray with unique strings
        return [...new Set(formattedGenres)];
    }
    /**
     * Utility method used for parsing an array of strings
     * representing dates to find the earliest release date
     * and return it as a string in yyyy-MM-dd fomrmat
     *
     * @param releases representing the release years in different regions
     * @returns the first release year formatted yyyy-MM-dd
     */
    static findFirstRelease(releases) {
        // Define regular expressions for matching the date formats
        const fullDateFormatRegex = /^[a-zA-Z]+\s+\d{1,2}(st|nd|rd|th)?,\s+\d{4}$/; // Example: "January 1, 2022" or "January 1st, 2022", works also for "nd", "rd" and "th" suffixes
        const yearOnlyFormatRegex = /^\d{4}$/; // Example: "2022"
        // Converts date strings in the releases array to Date objects
        const releasesDates = releases.map((dateString) => {
            dateString = dateString.trim();
            if (fullDateFormatRegex.test(dateString)) {
                //console.log("full date");
                const cleanedDateString = dateString.replace(/\b(\d{1,2})(st|nd|rd|th)\b/g, "$1");
                //console.log(cleanedDateString);
                return (0, date_fns_1.parse)(cleanedDateString, "MMMM dd, yyyy", new Date());
            }
            else if (yearOnlyFormatRegex.test(dateString)) {
                return (0, date_fns_1.parse)(dateString, "yyyy", new Date());
            }
            // If the date cannot be parsed, an arbitrary date 100 years from the current date is returned
            return (0, date_fns_1.add)(new Date(), { years: 100 });
        });
        // Finds the earliest Date
        if (releasesDates.length > 0) {
            const firstReleaseDate = releasesDates.reduce((earliest, current) => {
                return current < earliest ? current : earliest;
            });
            return (0, date_fns_1.format)(firstReleaseDate, "yyyy-MM-dd");
        }
        // Formats thec date to yyyy-MM-dd string
        return "";
    }
    /**
     * Utility method used for parsing a given input text (like
     * &quot;44&#189;&quot;) as double (like &quot;44.5&quot;). The input text
     * represents the amount of hours needed to play this game.
     *
     * @param text
     *            representing the hours
     * @return the pares time as double
     */
    static parseTime(text) {
        // '65&#189; Hours/Mins'; '--' if not known
        if (text.startsWith("--")) {
            return 0;
        }
        if (text.indexOf(" - ") > -1) {
            return HowLongToBeatParser.handleRange(text);
        }
        return HowLongToBeatParser.getTime(text);
    }
    /**
     * Parses a range of numbers and creates the average.
     * @param text
     *            like '5 Hours - 12 Hours' or '2½ Hours - 33½ Hours'
     * @return the arithmetic median of the range
     */
    static handleRange(text) {
        let range = text.split(" - ");
        let d = (HowLongToBeatParser.getTime(range[0]) +
            HowLongToBeatParser.getTime(range[1])) /
            2;
        return d;
    }
    /**
     * Parses a string to get a number
     * @param text,
     *            can be '12 Hours' or '5½ Hours' or '50 Mins'
     * @return the ttime, parsed from text
     */
    static getTime(text) {
        //check for Mins, then assume 1 hour at least
        const timeUnit = text.substring(text.indexOf(" ") + 1).trim();
        if (timeUnit === "Mins") {
            return 1;
        }
        let time = text.substring(0, text.indexOf(" "));
        if (time.indexOf("½") > -1) {
            return 0.5 + parseInt(time.substring(0, text.indexOf("½")));
        }
        return parseInt(time);
    }
}
exports.HowLongToBeatParser = HowLongToBeatParser;
//# sourceMappingURL=howlongtobeat.js.map