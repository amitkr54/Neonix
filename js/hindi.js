/* English -> Hindi typing for the neon designer.
 * Common sign words are built in; other words use Google Input Tools (unofficial, may stop working).
 * The customer can always edit the Hindi before it goes on the sign. */
(function () {
  const $ = (id) => document.getElementById(id);
  const roman = $("hindi-roman"), result = $("hindi-result"), chips = $("hindi-chips");
  const status = $("hindi-status"), sign = $("neon-text");
  if (!roman || !result || !sign) return;

  // Add your own popular words and phrases here (keys in small English letters).
  const WORDS = {
    "namaste": "नमस्ते", "swagat": "स्वागत", "swagat hai": "स्वागत है", "pyaar": "प्यार", "pyar": "प्यार",
    "zindagi": "ज़िंदगी", "dukaan": "दुकान", "dukan": "दुकान", "ghar": "घर", "shubh": "शुभ", "labh": "लाभ",
    "shubh labh": "शुभ लाभ", "vivah": "विवाह", "shubh vivah": "शुभ विवाह", "radhe": "राधे",
    "radhe radhe": "राधे राधे", "radhe krishna": "राधे कृष्ण", "jai shree ram": "जय श्री राम",
    "jai shri ram": "जय श्री राम", "jai mata di": "जय माता दी", "om namah shivaya": "ॐ नमः शिवाय",
    "shree ganesh": "श्री गणेश", "jai hanuman": "जय हनुमान", "mahadev": "महादेव", "sai ram": "साई राम", "rajesh": "राजेश", "pankaj": "पंकज",
  };

  let timer = null, latest = 0;
  const say = (t) => { status.textContent = t; };

  function show(list) {
    result.value = list[0] || "";
    chips.innerHTML = "";
    list.slice(1).forEach((word) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn btn-outline btn-xs";
      b.textContent = word;
      b.addEventListener("click", () => { result.value = word; });
      chips.appendChild(b);
    });
  }

  async function convert() {
    const text = roman.value.trim().toLowerCase().replace(/\s+/g, " ");
    const id = ++latest;
    if (!text) return show([]);
    if (WORDS[text]) { say("Check the spelling before using it."); return show([WORDS[text]]); }
    say("Converting…");
    try {
      const url = "https://inputtools.google.com/request?itc=hi-t-i0-und&num=5&ie=utf-8&oe=utf-8&text=" + encodeURIComponent(text);
      const data = await (await fetch(url)).json();
      if (id !== latest) return; // customer has typed more since
      if (data[0] !== "SUCCESS" || !data[1][0][1].length) throw new Error("no suggestion");
      show(data[1][0][1]);
      say("Check the spelling before using it. Suggestions come from Google.");
    } catch (_) {
      if (id !== latest) return;
      show([]);
      say("Could not convert. Please type or paste the Hindi text in the Hindi box.");
    }
  }

  // Put the approved Hindi into the designer's own text box, so all existing features apply.
  function use(asNewLine) {
    const hindi = result.value.trim();
    if (!hindi) return say("Type a word first.");
    let lines = [hindi];
    if (asNewLine) {
      const current = sign.value.split("\n").filter((l) => l.trim() && l.trim() !== "Your Text");
      if (current.length >= 3) return say("The sign already has 3 lines.");
      lines = current.concat(hindi);
    }
    sign.value = lines.join("\n");
    sign.dispatchEvent(new Event("input", { bubbles: true }));
    say("Added to your sign.");
  }

  // Clear the old result at once, so a stale word is never added by mistake.
  roman.addEventListener("input", () => {
    latest++;
    show([]);
    clearTimeout(timer);
    timer = setTimeout(convert, 400);
  });
  $("hindi-use").addEventListener("click", () => use(false));
  $("hindi-add").addEventListener("click", () => use(true));
})();
