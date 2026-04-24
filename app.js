// ==========================================
// 1. INSTANT SPLASH SCREEN REMOVAL
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    const splash = document.getElementById('splashScreen');
    const main = document.getElementById('mainContainer');
    
    // Remove the splash screen instantly with a quick 300ms fade
    splash.style.opacity = '0';
    setTimeout(() => {
        splash.style.display = 'none';
        main.style.display = 'block';
    }, 300); 
});

// ==========================================
// 2. WEATHER CODES & EMOJIS
// ==========================================
const weatherCodes = {
    0: { desc: "Clear sky", icon: "☀️" },
    1: { desc: "Mainly clear", icon: "🌤️" },
    2: { desc: "Partly cloudy", icon: "⛅" },
    3: { desc: "Overcast", icon: "☁️" },
    45: { desc: "Fog", icon: "🌫️" },
    48: { desc: "Depositing rime fog", icon: "🌁" },
    51: { desc: "Light drizzle", icon: "🌧️" },
    61: { desc: "Slight rain", icon: "🌦️" },
    71: { desc: "Slight snow fall", icon: "🌨️" },
    95: { desc: "Thunderstorm", icon: "⛈️" }
};

let debounceTimer;

// ==========================================
// 3. EVENT LISTENERS
// ==========================================
document.getElementById('searchBtn').addEventListener('click', handleSearch);
document.getElementById('cityInput').addEventListener('keyup', (e) => {
    if (e.key === 'Enter') handleSearch();
});

function handleSearch() {
    const city = document.getElementById('cityInput').value.trim();
    
    // Validation
    if (city.length < 2) {
        document.getElementById('validationMsg').innerText = "⚠️ Please enter at least 2 characters.";
        return;
    }
    document.getElementById('validationMsg').innerText = "";

    // Debounce (Wait 500ms before fetching to prevent spam)
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
        fetchWeatherData(city);
    }, 500);
}

// ==========================================
// 4. FETCH API (FAST ASYNC/AWAIT)
// ==========================================
async function fetchWeatherData(city) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s Timeout

    try {
        setLoading(true);
        hideError();

        // Step 1: Geocoding (Get Lat & Lon)
        const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${city}&count=1&language=en&format=json`;
        const geoRes = await fetch(geoUrl, { signal: controller.signal });
        
        if (!geoRes.ok) throw new Error(`HTTP Error: ${geoRes.status}`);
        
        const geoData = await geoRes.json();
        if (!geoData.results || geoData.results.length === 0) {
            showError("City not found. Please check your spelling.");
            return;
        }

        const { latitude, longitude, name, timezone } = geoData.results[0];

        // Step 2: Weather Forecast
        const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current_weather=true&hourly=relativehumidity_2m&daily=temperature_2m_max,temperature_2m_min,weathercode&timezone=auto`;
        const weatherRes = await fetch(weatherUrl, { signal: controller.signal });
        const weatherData = await weatherRes.json();

        clearTimeout(timeoutId); // Clear timeout since request succeeded
        updateUI(name, weatherData);
        
        // Step 3: jQuery Integration for Local Time
        fetchLocalTime(timezone);

    } catch (err) {
        if (err.name === 'AbortError') {
            showError("Request timed out after 10 seconds.");
        } else {
            showError("Network error: " + err.message);
        }
    } finally {
        setLoading(false);
    }
}

// ==========================================
// 5. UPDATE USER INTERFACE
// ==========================================
function updateUI(cityName, data) {
    const current = data.current_weather;
    const weatherInfo = weatherCodes[current.weathercode] || { desc: "Unknown", icon: "🌡️" };

    // Current Weather
    document.getElementById('cityName').innerText = cityName;
    document.getElementById('temp').innerText = current.temperature;
    document.getElementById('desc').innerText = `${weatherInfo.icon} ${weatherInfo.desc}`;
    
    // Grabbing first hour humidity as a mock for current humidity
    const currentHumidity = data.hourly.relativehumidity_2m[0] || "--";
    document.getElementById('humidity').innerText = currentHumidity;
    document.getElementById('wind').innerText = current.windspeed;

    // 7-Day Forecast Grid
    const forecastRow = document.getElementById('forecastRow');
    forecastRow.innerHTML = ""; // Clear old data
    
    for (let i = 0; i < 7; i++) {
        const dayCode = data.daily.weathercode[i];
        const dayInfo = weatherCodes[dayCode] || { desc: "Unknown", icon: "❓" };
        
        // Calculate Day Name (Today, Mon, Tue...)
        const dateObj = new Date();
        dateObj.setDate(dateObj.getDate() + i);
        const dayName = i === 0 ? "Today" : dateObj.toLocaleDateString('en-US', { weekday: 'short' });

        const card = `
            <div class="forecast-card">
                <h4>${dayName}</h4>
                <div class="forecast-emoji">${dayInfo.icon}</div>
                <p title="${dayInfo.desc}"><strong>H:</strong> ${data.daily.temperature_2m_max[i]}°</p>
                <p><strong>L:</strong> ${data.daily.temperature_2m_min[i]}°</p>
            </div>`;
        forecastRow.innerHTML += card;
    }
}

// ==========================================
// 6. JQUERY AJAX (LOCAL TIME)
// ==========================================
function fetchLocalTime(timezone) {
    // jQuery $.getJSON() with chaining
    $.getJSON(`https://worldtimeapi.org/api/timezone/${timezone}`)
        .done(function(data) {
            const time = new Date(data.datetime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
            $('#localTime').text(time);
        })
        .fail(function() {
            // Fallback to browser time if API fails
            $('#localTime').text(new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) + " (Local)");
        })
        .always(function() {
            console.log("Time request completed at: " + new Date().toISOString());
        });
}

// ==========================================
// 7. UTILITY FUNCTIONS (LOADERS & ERRORS)
// ==========================================
function setLoading(isLoading) {
    const textElements = document.querySelectorAll('.skeleton-text');
    const cards = document.querySelectorAll('.forecast-card');
    
    textElements.forEach(el => {
        isLoading ? el.classList.add('skeleton') : el.classList.remove('skeleton');
    });
    cards.forEach(el => {
        isLoading ? el.classList.add('skeleton') : el.classList.remove('skeleton');
    });
}

function showError(msg) {
    const banner = document.getElementById('errorBanner');
    banner.classList.remove('hidden');
    banner.classList.add('fade-in');
    document.getElementById('errorText').innerHTML = `⚠️ ${msg}`;
}

function hideError() {
    document.getElementById('errorBanner').classList.add('hidden');
}