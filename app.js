// All API addresses are kept in one place so they are easy to change.
var GEO_URL = "https://geocoding-api.open-meteo.com/v1/search";
var FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
var STORAGE_KEY = "lastCity";

var form = document.getElementById("form");
var cityInput = document.getElementById("city");
var goBtn = document.getElementById("go");
var statusBox = document.getElementById("status");
var currentBox = document.getElementById("current");
var forecastWrap = document.getElementById("forecastWrap");
var forecastBox = document.getElementById("forecast");

// Weather codes from the Open-Meteo documentation, as plain text labels.
var CODES = {
  0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast",
  45: "Fog", 48: "Freezing fog",
  51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle",
  56: "Freezing drizzle", 57: "Freezing drizzle",
  61: "Light rain", 63: "Rain", 65: "Heavy rain",
  66: "Freezing rain", 67: "Freezing rain",
  71: "Light snow", 73: "Snow", 75: "Heavy snow", 77: "Snow grains",
  80: "Rain showers", 81: "Rain showers", 82: "Heavy showers",
  85: "Snow showers", 86: "Heavy snow showers",
  95: "Thunderstorm", 96: "Thunderstorm with hail", 99: "Thunderstorm with hail"
};
function describe(code) { return CODES[code] || "Unknown"; }

// Step 1: turn a city name into coordinates.
async function findCity(name) {
  var url = GEO_URL + "?count=1&language=en&name=" + encodeURIComponent(name);
  var res = await fetch(url);
  if (!res.ok) throw new Error("The search service is not responding. Try again later.");
  var data = await res.json();
  if (!data.results || !data.results.length) {
    throw new Error("City not found. Check the spelling and try again.");
  }
  var c = data.results[0];
  return { name: c.name, country: c.country || "", lat: c.latitude, lon: c.longitude };
}

// Step 2: get current weather and a 5-day forecast for those coordinates.
async function getWeather(lat, lon) {
  var url = FORECAST_URL +
    "?latitude=" + lat + "&longitude=" + lon +
    "&current=temperature_2m,weather_code,wind_speed_10m" +
    "&daily=weather_code,temperature_2m_max,temperature_2m_min" +
    "&forecast_days=5&timezone=auto";
  var res = await fetch(url);
  if (!res.ok) throw new Error("Could not load the forecast. Try again later.");
  return res.json();
}

// Small helper: make an element with text (textContent keeps text safe).
function el(tag, className, text) {
  var node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function render(city, weather) {
  currentBox.innerHTML = "";
  var place = city.country ? city.name + ", " + city.country : city.name;
  currentBox.append(
    el("h2", "", place),
    el("p", "temp", Math.round(weather.current.temperature_2m) + "°C"),
    el("p", "cond", describe(weather.current.weather_code)),
    el("p", "wind", "Wind: " + weather.current.wind_speed_10m + " km/h")
  );
  currentBox.hidden = false;

  forecastBox.innerHTML = "";
  var d = weather.daily;
  d.time.forEach(function (day, i) {
    var label = new Date(day + "T00:00:00").toLocaleDateString("en-IN", {
      weekday: "short", day: "numeric", month: "short"
    });
    var card = el("article", "day");
    card.append(
      el("h3", "", label),
      el("p", "cond", describe(d.weather_code[i])),
      el("p", "range", Math.round(d.temperature_2m_max[i]) + "° / " + Math.round(d.temperature_2m_min[i]) + "°")
    );
    forecastBox.append(card);
  });
  forecastWrap.hidden = false;
}

function clearResults() {
  currentBox.hidden = true;
  forecastWrap.hidden = true;
}

async function search(name) {
  // Validation: empty or too short input
  if (!name) {
    statusBox.textContent = "Please type a city name.";
    clearResults();
    return;
  }
  statusBox.textContent = "Loading...";
  goBtn.disabled = true;
  try {
    var city = await findCity(name);
    var weather = await getWeather(city.lat, city.lon);
    render(city, weather);
    statusBox.textContent = "Showing weather for " + city.name + ".";
    try { localStorage.setItem(STORAGE_KEY, city.name); } catch (e) {}
  } catch (err) {
    clearResults();
    // A TypeError from fetch means the request never reached the server.
    statusBox.textContent = (err instanceof TypeError)
      ? "Network problem. Check your internet connection and try again."
      : err.message;
  } finally {
    goBtn.disabled = false;
  }
}

form.addEventListener("submit", function (e) {
  e.preventDefault();
  search(cityInput.value.trim());
});

// Remember the last city between visits.
try {
  var saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    cityInput.value = saved;
    search(saved);
  }
} catch (e) {}
