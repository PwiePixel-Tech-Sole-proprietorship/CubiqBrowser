'use strict';
// Eingebaute Liste bekannter Werbe- und Tracking-Domains. Subdomains werden mitgeblockt
// (z. B. „stats.g.doubleclick.net“ über „doubleclick.net“). Seiten selbst werden nie geblockt –
// nur Anfragen, die eine Seite an diese Dienste schickt.

module.exports = [
  // Google Werbung & Analyse
  'doubleclick.net', 'googlesyndication.com', 'googleadservices.com', 'google-analytics.com',
  'googletagmanager.com', 'googletagservices.com', 'adservice.google.com', 'adservice.google.de',
  'pagead2.googlesyndication.com', 'imasdk.googleapis.com', 'app-measurement.com', 'googleoptimize.com',
  'admob.com', 'adsense.com',
  // Meta / Facebook
  'connect.facebook.net', 'pixel.facebook.com', 'an.facebook.com', 'graph.instagram.com',
  // Microsoft
  'bat.bing.com', 'clarity.ms', 'c.bing.com', 'ads.microsoft.com', 'adnxs.com', 'adnxs-simple.com',
  // Amazon
  'amazon-adsystem.com', 'aax.amazon-adsystem.com', 'assoc-amazon.com',
  // X / Twitter, LinkedIn, TikTok, Snap, Pinterest, Reddit
  'ads-twitter.com', 'analytics.twitter.com', 'static.ads-twitter.com', 'ads.linkedin.com', 'px.ads.linkedin.com',
  'snap.licdn.com', 'analytics.tiktok.com', 'ads.tiktok.com', 'business-api.tiktok.com', 'sc-static.net',
  'tr.snapchat.com', 'ct.pinterest.com', 'analytics.pinterest.com', 'events.redditmedia.com', 'alb.reddit.com',
  // Werbenetzwerke
  'criteo.com', 'criteo.net', 'taboola.com', 'outbrain.com', 'outbrainimg.com', 'pubmatic.com', 'rubiconproject.com',
  'openx.net', 'casalemedia.com', 'indexww.com', 'adform.net', 'adition.com', 'smartadserver.com', 'teads.tv',
  'yieldlab.net', 'stroeerdigitalgroup.de', 'stroeerdigitalmedia.de', 'adscale.de', 'ligatus.com', 'plista.com',
  'media.net', 'contextweb.com', 'sharethrough.com', 'triplelift.com', '3lift.com', 'bidswitch.net', 'adsrvr.org',
  'mathtag.com', 'turn.com', 'serving-sys.com', 'sizmek.com', 'flashtalking.com', 'adroll.com', 'quantserve.com',
  'quantcount.com', 'zemanta.com', 'revcontent.com', 'mgid.com', 'propellerads.com', 'popads.net', 'popcash.net',
  'exoclick.com', 'juicyads.com', 'trafficjunky.net', 'adcolony.com', 'applovin.com', 'unityads.unity3d.com',
  'inmobi.com', 'vungle.com', 'chartboost.com', 'moatads.com', 'doubleverify.com', 'adsafeprotected.com',
  'scorecardresearch.com', 'imrworldwide.com', 'krxd.net', 'bluekai.com', 'demdex.net', 'everesttech.net',
  'omtrdc.net', '2o7.net', 'exelator.com', 'agkn.com', 'rlcdn.com', 'tapad.com', 'crwdcntrl.net', 'eyeota.net',
  'lijit.com', 'sovrn.com', 'gumgum.com', 'undertone.com', 'spotxchange.com', 'spotx.tv', 'springserve.com',
  'innovid.com', 'tremorhub.com', 'yieldmo.com', 'onetag-sys.com', 'smaato.net', 'districtm.io', 'emxdgt.com',
  'adkernel.com', 'adtelligent.com', 'richaudience.com', 'seedtag.com', 'improvedigital.com', '360yield.com',
  'adhese.com', 'adup-tech.com', 'nativendo.de', 'ad.360yield.com', 'adtech.de', 'advertising.com',
  // Analyse & Session-Aufzeichnung
  'hotjar.com', 'hotjar.io', 'mouseflow.com', 'fullstory.com', 'crazyegg.com', 'luckyorange.com', 'inspectlet.com',
  'smartlook.com', 'logrocket.com', 'mixpanel.com', 'segment.com', 'segment.io', 'amplitude.com', 'heap.io',
  'heapanalytics.com', 'kissmetrics.com', 'chartbeat.com', 'chartbeat.net', 'parsely.com',
  'nr-data.net', 'statcounter.com', 'histats.com', 'mc.yandex.ru', 'top-fwz1.mail.ru',
  'hs-analytics.net', 'hs-banner.com', 'pardot.com', 'marketo.net', 'mktoresp.com', 'bounceexchange.com',
  'wzrkt.com', 'clevertap-prod.com', 'branch.io', 'app.link', 'adjust.com', 'appsflyer.com', 'kochava.com',
  'singular.net', 'braze.com', 'pushwoosh.com', 'optimizely.com', 'vwo.com', 'visualwebsiteoptimizer.com',
  'abtasty.com', 'kameleoon.eu', 'contentsquare.net', 'clicktale.net', 'decibelinsight.net', 'quantummetric.com',
  'etracker.com', 'etracker.de', 'econda-monitor.de', 'webtrekk.net', 'wt-safetag.com', 'mapp.com', 'ioam.de',
  'xiti.com', 'atinternet.com', 'cxense.com', 'emetriq.de', 'adalliance.io', 'nuggad.net',
  'trackjs.com',
  // Fingerprinting & Datenhändler
  'fingerprintjs.com', 'fpjs.io', 'iovation.com', 'threatmetrix.com', 'online-metrix.net', 'acxiom.com',
  'liveramp.com', 'intentiq.com', 'id5-sync.com', 'zeotap.com', 'lotame.com', 'permutive.com', 'permutive.app',
  'adsymptotic.com', 'liadm.com', 'pippio.com', 'adobedtm.com',
];
