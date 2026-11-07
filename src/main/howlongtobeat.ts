import * as cheerio from "cheerio";
import { parse, format, add } from "date-fns";

import { HltbSearch } from "./hltbsearch";

export class HowLongToBeatService {
  private hltb: HltbSearch = new HltbSearch();

  constructor() {}

  /**
   * Get HowLongToBeatEntry from game id, by fetching the detail page like https://howlongtobeat.com/game.php?id=6974 and parsing it.
   * @param gameId the hltb internal gameid
   * @return Promise<HowLongToBeatEntry> the promise that, when fullfilled, returns the game
   */
  async detail(gameId: string): Promise<HowLongToBeatEntry> {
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

  /* Search method commented out, I don't need it personally and I won't update it

  async search(query: string, signal?: AbortSignal): Promise<Array<HowLongToBeatEntry>> {
    let searchTerms = query.split(' ');
    let search = await this.hltb.search(
      searchTerms,
      signal
    );
    // console.log(`Found ${search.count} results`);
    let hltbEntries = new Array<HowLongToBeatEntry>();
    for (const resultEntry of search.data) {
      hltbEntries.push(new HowLongToBeatEntry(
        '' + resultEntry.game_id, // game id is now a number, but I want to keep the model stable
        resultEntry.game_name,
        '', // no description
        resultEntry.profile_platform ? resultEntry.profile_platform.split(', ') : [],
        [["Main", "Main"] , ["Main + Extra", "Main + Extra"], ["Completionist", "Completionist"]],
        Math.round(resultEntry.comp_main / 3600),
        Math.round(resultEntry.comp_plus / 3600),
        Math.round(resultEntry.comp_100 / 3600),
        HowLongToBeatService.calcDistancePercentage(resultEntry.game_name, query),
        query
      ));
    }
    return hltbEntries;
  }
  */

  /**
   * Calculates the similarty of two strings based on the levenshtein distance in relation to the string lengths.
   * It is used to see how similar the search term is to the game name. This, of course has only relevance if the search term is really specific and matches the game name as good as possible.
   * When using a proper search index, this would be the ranking/rating and much more sophisticated than this helper.
   * @param text the text to compare to
   * @param term the string of which the similarity is wanted
   */
  /*
  static calcDistancePercentage(text: string, term: string): number {
    let longer: string = text.toLowerCase().trim();
    let shorter: string = term.toLowerCase().trim();
    if (longer.length < shorter.length) {
      // longer should always have
      // greater length
      let temp: string = longer;
      longer = shorter;
      shorter = temp;
    }
    let longerLength: number = longer.length;
    if (longerLength == 0) {
      return 1.0;
    }
    let distance = levenshtein.get(longer, shorter);
    return Math.round(((longerLength - distance) / longerLength) * 100) / 100;
  }
  */
}

/**
 * Encapsulates details of a game
 */
export class HowLongToBeatEntry {
  constructor(
    public readonly id: string,
    public readonly title: string,
    public readonly description?: string,
    public readonly imageUrl?: string,
    public readonly platforms?: string[],
    public readonly genres?: string[],
    public readonly developers?: string[],
    public readonly publishers?: string[],
    public readonly releaseDate?: string,
    public readonly timeLabels?: Array<string[]>,
    public readonly gameplayMain?: number,
    public readonly gameplayMainExtra?: number,
    public readonly gameplayCompletionist?: number,
    public readonly gameplayAllStyles?: number,
    public readonly additionalContent?: string[],
    public readonly mainGame?: string,
    public readonly gameplayCoOp?: number,
    public readonly gameplayCompetitive?: number,
  ) {}
}

/**
 * Internal helper class to parse html and create a HowLongToBeatEntry
 */
export class HowLongToBeatParser {
  private static excludedFields: string[] = [];
  private static useHtmlParser: boolean = false;

  /**
   * Switches between the default __NEXT_DATA__ JSON parser (false)
   * and the CSS selector based html parser (true).
   */
  static setHtmlParser(enabled: boolean) {
    this.useHtmlParser = enabled;
  }

  /**
   * Parses the detail page into a HowLongToBeatEntry.
   * Uses the embedded __NEXT_DATA__ JSON by default, or the html selectors if enabled with setHtmlParser.
   * @param html the html taken directly from the response of the hltb detail page
   * @param id the hltb internal id
   * @return HowLongToBeatEntry representing the page
   */
  static parseDetails(html: string, id: string): HowLongToBeatEntry {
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
  private static parseHtml(html: string, id: string): HowLongToBeatEntry {
    const $ = cheerio.load(html);
    const liElements = $("div[class*=_game_times] li");

    const gameName = $('div[class*="_profile_header"][class~="shadow_text"]')
      .first()
      .text()
      .trim();

    const gameDescription: string | undefined =
      !this.excludedFields.includes("description")
        ? $('div[class*="_profile_info"][class*="_large"]')
            .first()
            .text()
            .replace(/\s*\.\.\.Read More\s*/i, " ")
            .trim()
        : undefined;

    const imageUrl: string | undefined = !this.excludedFields.includes(
      "image-url",
    )
      ? $('div[class*="_game_image"][class~="desktop_hide"]')
          .first()
          .find("img")
          .attr("src")
          ?.trim() ?? ""
      : undefined;

    let timeLabels: Array<string[]> | undefined; // = new Array<string[]>();
    let gameplayMain: number | undefined; // = 0;
    let gameplayMainExtra: number | undefined; // = 0;
    let gameplayComplete: number | undefined; // = 0;
    let gameplayAllStyles: number | undefined; // = 0;
    let platforms: string[] | undefined =
      !HowLongToBeatParser.excludedFields.includes("platforms")
        ? []
        : undefined;
    let genres: string[] | undefined =
      !HowLongToBeatParser.excludedFields.includes("genres") ? [] : undefined;
    let developers: string[] | undefined =
      !HowLongToBeatParser.excludedFields.includes("developers")
        ? []
        : undefined;
    let publishers: string[] | undefined =
      !HowLongToBeatParser.excludedFields.includes("publishers")
        ? []
        : undefined;
    let firstRelease: string | undefined;
    let releases: string[] = [];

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
          if (value) releases.push(value);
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
      const timeBlocks = $(
        'li, div[class*="_stat"][class*="time_"], div[class*="_primary"][class*="time_"]'
      );

      timeBlocks.each(function () {
        const label = $(this).find("h4").first().text().trim();
        const rawTime = $(this).find("h5").first().text().trim();

        if (!label || !rawTime) return;

        const time = HowLongToBeatParser.parseTime(rawTime);

        if (
          !HowLongToBeatParser.excludedFields.includes("time-main") &&
          ["Main Story", "Single-Player", "Solo"].some(l =>
            label.startsWith(l)
          )
        ) {
          gameplayMain = time;
          timeLabels!.push(["gameplayMain", label]);
          return;
        }

        if (
          !HowLongToBeatParser.excludedFields.includes("time-extra") &&
          ["Main + Sides", "Co-Op"].some(l =>
            label.startsWith(l)
          )
        ) {
          gameplayMainExtra = time;
          timeLabels!.push(["gameplayMainExtra", label]);
          return;
        }

        if (
          !HowLongToBeatParser.excludedFields.includes("time-completionist") &&
          ["Completionist", "Vs."].some(l =>
            label.startsWith(l)
          )
        ) {
          gameplayComplete = time;
          timeLabels!.push(["gameplayComplete", label]);
          return;
        }

        if (
          !HowLongToBeatParser.excludedFields.includes("time-all-styles") &&
          (
            label.startsWith("All Styles") ||
            label === "HowLongToBeat"
          )
        ) {
          gameplayAllStyles = time;
          timeLabels!.push(["gameplayAllStyles", label]);
        }
      });
    }

    // Parses co-op / competitive times from the "Multi-Player" table
    let gameplayCoOp: number | undefined;
    let gameplayCompetitive: number | undefined;
    if (!HowLongToBeatParser.excludedFields.includes("time")) {
      const mp = HowLongToBeatParser.parseMultiPlayerTimes($);
      if (!HowLongToBeatParser.excludedFields.includes("time-coop") && mp.coOp) {
        gameplayCoOp = mp.coOp;
        timeLabels!.push(["gameplayCoOp", "Co-Op"]);
      }
      if (
        !HowLongToBeatParser.excludedFields.includes("time-competitive") &&
        mp.competitive
      ) {
        gameplayCompetitive = mp.competitive;
        timeLabels!.push(["gameplayCompetitive", "Competitive"]);
      }
    }

    // Parses DLCs (or main game if a DLC is being scraped)
    const { additionalContent, mainGame } =
      HowLongToBeatParser.parseRelatedGames($);

    return new HowLongToBeatEntry(
      id,
      gameName,
      gameDescription,
      imageUrl,
      platforms,
      genres,
      developers,
      publishers,
      firstRelease,
      timeLabels,
      gameplayMain,
      gameplayMainExtra,
      gameplayComplete,
      gameplayAllStyles,
      additionalContent,
      mainGame,
      gameplayCoOp,
      gameplayCompetitive,
    );
  }

  /**
   * Parses DLCs (or the main game if a DLC is being scraped) from the html tables.
   * Shared by the html and __NEXT_DATA__ parsers.
   */
  private static parseRelatedGames($: cheerio.CheerioAPI): {
    additionalContent: string[];
    mainGame: string | undefined;
  } {
    const additionalContent: string[] = [];
    let mainGame: string | undefined;

    $("tbody.spreadsheet").each(function () {
      const table = $(this).closest("table");
      const tableHead = table.children().first();
      const tableHeadRow = tableHead.children().first();
      const tableTitle = tableHeadRow.children().first();

      if (
        !HowLongToBeatParser.excludedFields.includes("dlc") &&
        tableTitle.text().trim().includes("Additional Content")
      ) {
        $(this)
          .find("a")
          .each(function () {
            additionalContent.push($(this).text().trim());
          });
      } else if (tableTitle.text().trim().includes("Main Game")) {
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
  private static parseNextData(html: string, id: string): HowLongToBeatEntry {
    const $ = cheerio.load(html);
    const raw = $("script#__NEXT_DATA__").first().html();
    if (!raw) throw new Error("__NEXT_DATA__ script tag not found");

    const pageData = JSON.parse(raw)?.props?.pageProps?.game?.data;
    const game = pageData?.game?.[0];
    if (!game) throw new Error("game data not found in __NEXT_DATA__");

    const ex = HowLongToBeatParser.excludedFields;
    const list = (value?: string) =>
      (value ?? "")
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean);
    const hours = (seconds?: number) => {
      if (!seconds) return 0;
      if (seconds < 3600) return 1; // html parser treats minutes as 1 hour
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

    let firstRelease: string | undefined;
    if (!ex.includes("release-date")) {
      const dates = [
        game.release_world,
        game.release_na,
        game.release_eu,
        game.release_jp,
      ]
        .filter((d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d))
        .filter((d: string) => !d.startsWith("0000"))
        .sort();
      firstRelease = dates[0];
    }

    let timeLabels: Array<string[]> | undefined;
    let gameplayMain: number | undefined;
    let gameplayMainExtra: number | undefined;
    let gameplayComplete: number | undefined;
    let gameplayAllStyles: number | undefined;

    if (!ex.includes("time")) {
      timeLabels = [];
      const times: Array<[string, string, string, number | undefined]> = [
        ["time-all-styles", "gameplayAllStyles", "HowLongToBeat", game.comp_all],
        ["time-main", "gameplayMain", "Main Story", game.comp_main],
        ["time-extra", "gameplayMainExtra", "Main + Sides", game.comp_plus],
        ["time-completionist", "gameplayComplete", "Completionist", game.comp_100],
      ];
      for (const [field, key, label, seconds] of times) {
        if (ex.includes(field) || !seconds) continue;
        const value = hours(seconds);
        timeLabels.push([key, label]);
        if (key === "gameplayAllStyles") gameplayAllStyles = value;
        else if (key === "gameplayMain") gameplayMain = value;
        else if (key === "gameplayMainExtra") gameplayMainExtra = value;
        else gameplayComplete = value;
      }
    }

    // Co-op / competitive times are only available in the html "Multi-Player" table
    let gameplayCoOp: number | undefined;
    let gameplayCompetitive: number | undefined;
    if (!ex.includes("time")) {
      const mp = HowLongToBeatParser.parseMultiPlayerTimes($);
      if (!ex.includes("time-coop") && mp.coOp) {
        gameplayCoOp = mp.coOp;
        timeLabels!.push(["gameplayCoOp", "Co-Op"]);
      }
      if (!ex.includes("time-competitive") && mp.competitive) {
        gameplayCompetitive = mp.competitive;
        timeLabels!.push(["gameplayCompetitive", "Competitive"]);
      }
    }

    // Relationships: the parent game of a DLC, or DLCs/mods of a game
    const additionalContent: string[] = [];
    let mainGame: string | undefined;
    const relationships: any[] = pageData.relationships ?? [];
    for (const rel of relationships) {
      if (rel.game_type === "game") {
        mainGame = rel.game_name;
      } else if (!ex.includes("dlc")) {
        additionalContent.push(rel.game_name);
      }
    }

    return new HowLongToBeatEntry(
      id,
      game.game_name,
      !ex.includes("description") ? (game.profile_summary ?? "").replace(/\r\n?/g, "\n").trim() : undefined,
      !ex.includes("image-url") && game.game_image
        ? `${HltbSearch.IMAGE_URL}${game.game_image}?width=760`
        : undefined,
      platforms,
      genres,
      developers,
      publishers,
      firstRelease,
      timeLabels,
      gameplayMain,
      gameplayMainExtra,
      gameplayComplete,
      gameplayAllStyles,
      additionalContent,
      mainGame,
      gameplayCoOp,
      gameplayCompetitive,
    );
  }

  /**
   * Reads the "Multi-Player" table (Co-Op / Competitive rows) and returns
   * the Average column in hours. Values are 0 when the row is missing or unknown.
   */
  private static parseMultiPlayerTimes($: cheerio.CheerioAPI): {
    coOp: number;
    competitive: number;
  } {
    const result = { coOp: 0, competitive: 0 };

    $("table").each(function () {
      const head = $(this).find("thead").first().text().trim();
      if (!head.startsWith("Multi-Player")) return;

      $(this)
        .find("tbody tr")
        .each(function () {
          const cells = $(this).children();
          const label = cells.eq(0).text().trim();
          const average = cells.eq(2).text().trim();
          if (!average) return;

          if (label === "Co-Op") {
            result.coOp = HowLongToBeatParser.parseTime(average);
          } else if (label === "Competitive") {
            result.competitive = HowLongToBeatParser.parseTime(average);
          }
        });
    });

    return result;
  }

  static excludeFields(fields: string[]) {
    this.excludedFields = fields;
  }

  static includeFields(fields: string[]) {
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

  private static extractListField(
    el: any,
    labels: string[]
  ): string[] | null {
    const label = el.children("strong").first().text().trim();

    if (!labels.includes(label.replace(/:$/, ""))) return null;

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
      .map((v: string) => v.trim())
      .filter(Boolean);
  }

  // Replaces some genres with more appropriate values (for me at least)
  // It also prevents the duplication of the genre 'Side scrolling' and different values for RPG games
  private static formatGenres(genres: string[]) {
    let formattedGenres: string[] = [];

    formattedGenres = genres.map((genre) => {
      if (genre.toLowerCase() === "platform") {
        return "Platformer";
      } else if (
        genre.toLowerCase() === "side" ||
        genre.toLowerCase() === "scrolling"
      ) {
        return "Side scrolling";
      } else if (
        genre.toLowerCase() === "role-playing" ||
        genre.toLowerCase() === "role playing"
      ) {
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
  private static findFirstRelease(releases: string[]) {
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
        return parse(cleanedDateString, "MMMM dd, yyyy", new Date());
      } else if (yearOnlyFormatRegex.test(dateString)) {
        return parse(dateString, "yyyy", new Date());
      }
      // If the date cannot be parsed, an arbitrary date 100 years from the current date is returned
      return add(new Date(), { years: 100 });
    });

    // Finds the earliest Date
    if (releasesDates.length > 0) {
      const firstReleaseDate = releasesDates.reduce((earliest, current) => {
        return current < earliest ? current : earliest;
      });
      return format(firstReleaseDate, "yyyy-MM-dd");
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
  private static parseTime(text: string): number {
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
  private static handleRange(text: string): number {
    let range: Array<string> = text.split(" - ");
    let d: number =
      (HowLongToBeatParser.getTime(range[0]) +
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
  private static getTime(text: string): number {
    //check for Mins, then assume 1 hour at least
    const timeUnit = text.substring(text.indexOf(" ") + 1).trim();
    if (timeUnit === "Mins") {
      return 1;
    }
    let time: string = text.substring(0, text.indexOf(" "));
    if (time.indexOf("½") > -1) {
      return 0.5 + parseInt(time.substring(0, text.indexOf("½")));
    }
    return parseInt(time);
  }
}
