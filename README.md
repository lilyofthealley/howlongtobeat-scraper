# HowLongToBeat Scraper

This is a simple scraper to get information about games from [HowLongToBeat](https://howlongtobeat.com).

The project is based on [ckatzorke](https://github.com/ckatzorke) [Howlongtobeat API](https://github.com/ckatzorke/howlongtobeat).

## Usage

Navigate to the project directory and install dependencies with:

```npm install```

Build the TypeScript sources, then run the scraper:

```npm run build```

```npm start```

The scraper parses the page's embedded JSON by default. Pass `--html` to use the CSS selector parser instead (`npm start -- --html`). `--include <fields>` and `--exclude <fields>` choose which fields end up in the output.

Feed it an id and the response will be written in the json_outputs directory found in the root of the project.

![Enter ID](assets/enter_id.png)

![Response](assets/response_example.png)

## License

This project is licensed under the DO WHAT THE FUCK YOU WANT TO PUBLIC LICENSE - see the [LICENSE file](LICENSE.txt) for details.