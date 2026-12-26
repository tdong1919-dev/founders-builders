/* Founders & Builders — the community's real schedule. Shared by the calendar, community page and search.
 *
 * To change what the site shows, edit WEEKLY (repeating sessions) or DATED (one-off events) below.
 * When Meetup has a page for a weekly session, add it to RSVP so the link opens that exact session.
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

  // Meetup's number for each weekly session. A date that is not here links to the full list of events.
  var RSVP = {
    "2026-12-27": "317739414", "2026-12-29": "317769965",
    "2027-01-03": "317826602", "2027-01-05": "317856284",
    "2027-01-10": "317912355", "2027-01-12": "317941292"
  };

  var WEEKLY = [
    {
      id: "scale-up-sunday", weekday: 0, title: "Scale Up Sunday", category: "Office Hours",
      city: "Virtual", time: "2:00–2:30 PM ET", clock: ["140000", "143000"], location: "Online on Google Meet. Sessions are recorded.",
      description: "Bring one problem that is holding your business back. We work through one or two member examples and leave with a next step to test.",
      rsvpLink: LINKS.meetupEvents
    },
    {
      id: "late-night-code-connect", weekday: 2, title: "Late Night Code & Connect", category: "Meetup",
      city: "Virtual", time: "8:30–9:30 PM ET", clock: ["203000", "213000"], location: "Online on Google Meet. Sessions are recorded.",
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
      category: "Pitch Competition", city: "Washington, DC", time: "Time to be announced", allDay: true, location: "Washington, DC and online. Venue to be announced.",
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
    if (!source.date && RSVP[date]) event.rsvpLink = LINKS.meetupEvents + RSVP[date] + "/";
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

  // Opens a filled-in event in Google Calendar. Null when the start and end are not both known.
  function googleCalendar(event) {
    if (!event.clock && !event.allDay) return null;
    var day = event.date.replace(/-/g, "");
    var query = new URLSearchParams({
      action: "TEMPLATE", text: event.title, ctz: "America/New_York",
      dates: event.clock ? day + "T" + event.clock[0] + "/" + day + "T" + event.clock[1] : day + "/" + addDays(event.date, 1).replace(/-/g, ""),
      location: event.repeats ? "Google Meet" : event.location,
      details: event.repeats ? "RSVP for the link: " + LINKS.meetupEvents : event.description
    });
    if (event.repeats) query.set("recur", "RRULE:FREQ=WEEKLY");
    return "https://calendar.google.com/calendar/render?" + query;
  }

  var api = { WEEKLY: WEEKLY, DATED: DATED, LINKS: LINKS, upcoming: upcoming, next: next, easternDate: easternDate, formatDate: formatDate, googleCalendar: googleCalendar };
  if (typeof module === "object" && module.exports) { module.exports = api; return; }
  root.FBCommunityEvents = api;

  var doc = root.document;
  function make(tag, className, text) {
    var node = doc.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }
  function anchor(href, text, external) {
    var node = make("a", "", text);
    node.href = href;
    if (external) { node.target = "_blank"; node.rel = "noopener noreferrer"; }
    return node;
  }

  function dayTile(event) {
    var p = event.date.split("-").map(Number), tile = make("span", "day", new Date(Date.UTC(p[0], p[1] - 1, 1)).toLocaleDateString("en-US", { timeZone: "UTC", month: "short" }));
    tile.append(make("b", "", String(p[2])));
    tile.setAttribute("aria-hidden", "true"); // The words beside it say the date.
    return tile;
  }

  // Home and the feed: show what is next. The page's plain links stay in place if this cannot run.
  var list = doc.getElementById("nextEvents");
  if (list) {
    next().forEach(function (event) {
      if (list.classList.contains("next-events")) { // Home keeps its plain words.
        var line = make("li");
        line.append(
          make("span", "next-events__when", formatDate(event.date) + " · " + event.time),
          anchor(event.detailsPage || event.rsvpLink, event.title, !event.detailsPage),
          make("span", "next-events__where", event.location)
        );
        list.append(line);
        return;
      }
      var item = make("li"), words = make("div", "dates__text");
      words.append(
        anchor(event.detailsPage || event.rsvpLink, event.title, !event.detailsPage),
        make("span", "", formatDate(event.date) + " · " + event.time)
      );
      item.append(dayTile(event), words);
      list.append(item);
    });
    list.hidden = false;
  }

  // Events page: one entry per event, with its RSVP and calendar links.
  var full = doc.getElementById("eventList");
  if (full) {
    next().forEach(function (event) {
      var item = make("li"), words = make("div", "dates__text"), actions = make("div", "dates__acts");
      var day = new Date(event.date + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", weekday: "long" });
      words.append(
        make("h2", "", event.title),
        make("p", "", event.repeats ? "Every " + day + ", " + event.time : formatDate(event.date) + " · " + event.time),
        make("p", "", event.repeats ? "Online" : event.location)
      );
      var main = event.detailsPage ? anchor(event.detailsPage, "See how it works") : anchor(event.rsvpLink, "RSVP on Meetup", true);
      main.className = "btn";
      actions.append(main);
      var google = googleCalendar(event);
      if (google) {
        var add = make("span", "dates__add", "Add to calendar: ");
        add.append(anchor(google, "Google", true), "or", anchor("assets/calendar/" + event.series + ".ics", "Apple and Outlook"));
        actions.append(add);
      }
      var more = make("details", "dates__more");
      more.append(make("summary", "", "What happens"), make("p", "", event.description));
      item.append(dayTile(event), words, more, actions);
      full.append(item);
    });
    full.hidden = false;
  }
})(typeof window === "object" ? window : globalThis);
