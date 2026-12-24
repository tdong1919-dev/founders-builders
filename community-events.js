/* Founders & Builders — the community's real schedule. Shared by the calendar, community page and search.
 *
 * To change what the site shows, edit WEEKLY (repeating sessions) or DATED (one-off events) below.
 * Only list an event once its date is confirmed. Finished events drop off by themselves.
 * All dates and times are US Eastern.
 */
(function (root) {
  "use strict";

  var LINKS = {
    meetup: "https://www.meetup.com/dmv_builders/",
    meetupEvents: "https://www.meetup.com/dmv_builders/events/",
    discord: "https://discord.gg/Fv4Gg3UFjg"
  };

  var WEEKLY = [
    {
      id: "scale-up-sunday", weekday: 0, title: "Scale Up Sunday", category: "Office Hours",
      city: "Virtual", time: "2:00–3:00 PM ET", location: "Online on Google Meet. Sessions are recorded.",
      description: "Bring one problem that is holding your business back. We work through one or two member examples and leave with a next step to test.",
      rsvpLink: LINKS.meetupEvents
    },
    {
      id: "late-night-code-connect", weekday: 2, title: "Late Night Code & Connect", category: "Meetup",
      city: "Virtual", time: "8:30–9:30 PM ET", location: "Online on Google Meet. Sessions are recorded.",
      description: "A weekly conversation for founders, developers and creators. Bring what you’re building, one useful question, and something you can help with.",
      rsvpLink: LINKS.meetupEvents
    }
  ];

  var DATED = [
    {
      id: "new-years-party-2026", date: "2026-12-31", title: "New Year’s Party for Founders, Investors, and Tech",
      category: "Other", city: "Washington, DC", time: "9:00 PM ET", location: "Arlo Washington DC, 333 G St NW, Washington, DC",
      description: "Ring in 2027 with fellow founders and builders at a rooftop party. RSVP on Meetup; entry needs a separate ticket.",
      rsvpLink: "https://www.meetup.com/dmv_builders/events/317765547/"
    },
    {
      id: "pitch-competition-2027", date: "2027-02-27", title: "Founders & Builders Pitch Competition",
      category: "Pitch Competition", city: "Washington, DC", time: "Time to be announced", location: "Washington, DC and online. Venue to be announced.",
      description: "Thirty founders, 60 seconds each, and the crowd picks the winner. Free to apply, pitch, watch and vote.",
      detailsPage: "pitch.html"
    }
  ];

  function pad(n) { return String(n).padStart(2, "0"); }

  // The current calendar date in US Eastern, whatever timezone the visitor is in.
  function easternDate(now) {
    var parts = {};
    new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(now || new Date()).forEach(function (p) { parts[p.type] = p.value; });
    return parts.year + "-" + parts.month + "-" + parts.day;
  }

  // Date-only arithmetic in UTC, so daylight-saving changes never shift a day.
  function addDays(iso, n) {
    var p = iso.split("-").map(Number);
    var d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n));
    return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate());
  }
  function weekday(iso) {
    var p = iso.split("-").map(Number);
    return new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay();
  }

  function build(source, date) {
    var event = { host: "Founders & Builders", sourcePlatform: "Founders & Builders" };
    Object.keys(source).forEach(function (key) { if (key !== "weekday") event[key] = source[key]; });
    event.date = date;
    event.repeats = source.date ? "" : "Weekly";
    event.series = source.id;
    event.id = source.date ? source.id : source.id + "-" + date;
    return event;
  }

  // Every upcoming date, soonest first. Weekly sessions repeat for the given number of weeks.
  function upcoming(now, weeks) {
    var today = easternDate(now);
    var list = DATED.filter(function (e) { return e.date >= today; }).map(function (e) { return build(e, e.date); });
    WEEKLY.forEach(function (series) {
      var first = addDays(today, (series.weekday - weekday(today) + 7) % 7);
      for (var i = 0; i < (weeks || 6); i++) list.push(build(series, addDays(first, i * 7)));
    });
    return list.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  }

  // One entry per event: the next date of each weekly session plus every dated event.
  function next(now) { return upcoming(now, 1); }

  function formatDate(iso) {
    var p = iso.split("-").map(Number);
    return new Date(Date.UTC(p[0], p[1] - 1, p[2])).toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" });
  }

  var api = { LINKS: LINKS, upcoming: upcoming, next: next, easternDate: easternDate, formatDate: formatDate };
  if (typeof module === "object" && module.exports) { module.exports = api; return; }
  root.FBCommunityEvents = api;

  // Community page: show what is next. The page's plain links stay in place if this cannot run.
  var list = root.document.getElementById("nextEvents");
  if (!list) return;
  next().forEach(function (event) {
    var item = root.document.createElement("li");
    var when = root.document.createElement("span");
    var link = root.document.createElement("a");
    var where = root.document.createElement("span");
    when.className = "next-events__when";
    when.textContent = formatDate(event.date) + " · " + event.time;
    link.href = event.detailsPage || event.rsvpLink;
    if (!event.detailsPage) { link.target = "_blank"; link.rel = "noopener noreferrer"; }
    link.textContent = event.title;
    where.className = "next-events__where";
    where.textContent = event.location;
    item.append(when, link, where);
    list.append(item);
  });
  list.hidden = false;
})(typeof window === "object" ? window : globalThis);
