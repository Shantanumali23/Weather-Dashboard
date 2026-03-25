let lineChart, barChart, pieChart;
let globalWeather = null;

// Helper to determine weather description from codes
const getWeatherDesc = (code) => {
    const codes = { 0: "Clear Sky", 1: "Mainly Clear", 2: "Partly Cloudy", 3: "Overcast", 45: "Foggy", 61: "Rainy", 95: "Thunderstorm" };
    return codes[code] || "Cloudy";
};

async function updateDashboard(city = "Pimpri-Chinchwad") {
    try {
        const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${city}&count=1&format=json`);
        const geoData = await geoRes.json();

        if (!geoData.results) return alert("City not found!");

        const { latitude, longitude, name, country_code } = geoData.results[0];
        document.getElementById('locLabel').innerText = `${name}, ${country_code}`;

        const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,surface_pressure,wind_speed_10m,visibility,uv_index&hourly=temperature_2m,precipitation_probability,relative_humidity_2m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto`;
        const weatherRes = await fetch(weatherUrl);
        globalWeather = await weatherRes.json();

        renderTabs();
        loadDay(0);
    } catch (err) {
        console.error("API Error:", err);
    }
}

function renderTabs() {
    const container = document.getElementById('tabsContainer');
    container.innerHTML = globalWeather.daily.time.map((time, i) => {
        const date = new Date(time);
        const day = i === 0 ? "Today" : date.toLocaleDateString('en-US', { weekday: 'short' });
        const dateStr = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        return `
            <div class="day-tab shadow-hover ${i === 0 ? 'active' : ''}" onclick="selectTab(this, ${i})">
                <div>${day}</div>
                <div style="font-size:0.75rem; opacity:0.8">${dateStr}</div>
                <b>${Math.round(globalWeather.daily.temperature_2m_max[i])}°</b>
            </div>`;
    }).join('');
}

function selectTab(element, index) {
    document.querySelectorAll('.day-tab').forEach(t => t.classList.remove('active'));
    element.classList.add('active');
    loadDay(index);
}

function loadDay(dayIndex) {
    const isToday = dayIndex === 0;
    const cur = globalWeather.current;
    const hourly = globalWeather.hourly;

    // Source of Truth for Humidity matching
    const humidityVal = isToday ? cur.relative_humidity_2m : hourly.relative_humidity_2m[dayIndex * 24 + 12];
    document.getElementById('humVal').innerText = `${humidityVal}%`;

    // Metrics Update
    document.getElementById('mainTemp').innerText = `${Math.round(isToday ? cur.temperature_2m : globalWeather.daily.temperature_2m_max[dayIndex])}°`;
    document.getElementById('weatherDesc').innerText = getWeatherDesc(isToday ? cur.weather_code : globalWeather.daily.weather_code[dayIndex]);
    document.getElementById('windVal').innerText = `${isToday ? cur.wind_speed_10m : 4.5} m/s`;
    document.getElementById('visVal').innerText = `${isToday ? (cur.visibility / 1000).toFixed(0) : 10}km`;
    document.getElementById('pressVal').innerText = `${isToday ? Math.round(cur.surface_pressure) : 1013} hPa`;
    document.getElementById('uvVal').innerText = `${isToday ? Math.round(cur.uv_index) : 2} UV`;
    document.getElementById('dewVal').innerText = `${Math.round(cur.temperature_2m - ((100 - cur.relative_humidity_2m) / 5))}°`;

    // Graph Data Slicing
    const startIdx = dayIndex * 24;
    const hours = ["9AM", "12PM", "3PM", "6PM", "9PM", "12AM"];
    const temps = hourly.temperature_2m.slice(startIdx + 9, startIdx + 15);
    const rain = hourly.precipitation_probability.slice(startIdx + 9, startIdx + 15);

    drawCharts(hours, temps, rain, humidityVal);
}

function drawCharts(labels, temps, rain, hum) {
    const config = {
        responsive: true, maintainAspectRatio: false,
        scales: {
            x: { ticks: { color: '#333' }, grid: { display: false } },
            y: { ticks: { color: '#333' }, grid: { color: 'rgba(0,0,0,0.05)' } }
        },
        plugins: { legend: { display: false } }
    };

    if (lineChart) lineChart.destroy();
    lineChart = new Chart(document.getElementById('lineChart'), {
        type: 'line',
        data: { labels, datasets: [{ data: temps, borderColor: '#ff5722', tension: 0.4, fill: true, backgroundColor: 'rgba(255,87,34,0.1)' }] },
        options: config
    });

    if (barChart) barChart.destroy();
    barChart = new Chart(document.getElementById('barChart'), {
        type: 'bar',
        data: { labels, datasets: [{ data: rain, backgroundColor: '#2196f3', borderRadius: 6 }] },
        options: config
    });

    if (pieChart) pieChart.destroy();
    pieChart = new Chart(document.getElementById('pieChart'), {
        type: 'doughnut',
        data: { labels: ['Humidity', 'Air'], datasets: [{ data: [hum, 100 - hum], backgroundColor: ['#4caf50', '#f0f0f0'] }] },
        options: { cutout: '75%', plugins: { legend: { display: true, position: 'bottom' } } }
    });
}

window.onload = () => updateDashboard();