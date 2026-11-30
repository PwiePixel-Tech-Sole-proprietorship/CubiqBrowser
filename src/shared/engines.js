'use strict';
// Suchmaschinen für Adressleiste und Startseite. {q} wird durch die Suchanfrage ersetzt.
// suggest: Adresse für Vorschläge im OpenSearch-Format ([query, [vorschlag, …]]).

(function (root) {
  const engines = {
    duckduckgo: {
      name: 'DuckDuckGo',
      search: 'https://duckduckgo.com/?q={q}',
      suggest: 'https://duckduckgo.com/ac/?q={q}&type=list',
      home: 'https://duckduckgo.com',
    },
    startpage: {
      name: 'Startpage',
      search: 'https://www.startpage.com/sp/search?query={q}',
      suggest: 'https://www.startpage.com/osuggestions?q={q}',
      home: 'https://www.startpage.com',
    },
    brave: {
      name: 'Brave Search',
      search: 'https://search.brave.com/search?q={q}',
      suggest: 'https://search.brave.com/api/suggest?q={q}',
      home: 'https://search.brave.com',
    },
    google: {
      name: 'Google',
      search: 'https://www.google.com/search?q={q}',
      suggest: 'https://suggestqueries.google.com/complete/search?client=firefox&q={q}',
      home: 'https://www.google.com',
    },
    bing: {
      name: 'Bing',
      search: 'https://www.bing.com/search?q={q}',
      suggest: 'https://api.bing.com/osjson.aspx?query={q}',
      home: 'https://www.bing.com',
    },
    ecosia: {
      name: 'Ecosia',
      search: 'https://www.ecosia.org/search?q={q}',
      suggest: 'https://ac.ecosia.org/autocomplete?q={q}&type=list',
      home: 'https://www.ecosia.org',
    },
  };

  if (typeof module === 'object' && module.exports) module.exports = engines;
  else root.CubiqEngines = engines;
})(typeof self !== 'undefined' ? self : this);
