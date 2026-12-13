// Hava durumu modülü
const weatherModule = (function () {
    // Özel değişkenler
    const apiKey = 'bc9ee4dc966affd2c33c7358511d1510';
    const city = 'Arnavutköy,TR';
    let weatherDescElement;
    let timeCardElement;
    let liveWeather;
    let previewTimer = null;
    let previewing = false;
    let initialPortrait;
    // OpenWeather condition, id, °C, wind (m/s), daytime and nighttime samples.
    const scenes = {
        clear: ['Clear', 800, 24, 1, '08:00', '20:45'],
        clouds: ['Clouds', 802, 20, 3, '13:30', '21:00'],
        overcast: ['Clouds', 804, 16, 4, '14:15', '21:30'],
        wind: ['Wind', 771, 14, 12, '15:00', '22:00'],
        drizzle: ['Drizzle', 301, 13, 2, '15:30', '22:30'],
        rain: ['Rain', 501, 10, 7, '16:00', '23:00'],
        storm: ['Thunderstorm', 211, 9, 16, '16:15', '23:45'],
        snow: ['Snow', 601, -2, 4, '10:30', '01:15'],
        fog: ['Fog', 741, 6, 1, '09:00', '04:30']
    };

    // Modül başlatma
    function init() {
        weatherDescElement = document.getElementById('weather-description');
        timeCardElement = document.querySelector('.time-card');
        initialPortrait = document.getElementById('weather-portrait').getAttribute('href');

        // Sayfa yüklendiğinde hava durumunu getir
        getWeatherData();

        // Her 30 dakikada bir hava durumunu güncelle
        setInterval(getWeatherData, 30 * 60 * 1000);

        // Local-only deep link for checking the morning without DevTools.
        if (['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname)) {
            const morning = '#sabah';
            const showMorning = () => preview('clear', scenes.clear[4]);
            if (location.hash === morning) showMorning();
            window.addEventListener('hashchange', event => {
                if (location.hash === morning) showMorning();
                else if (new URL(event.oldURL).hash === morning) stopPreview();
            });
        }

        return this;
    }

    // Hava durumu verilerini getir
    async function getWeatherData() {
        try {
            console.log(`Hava durumu verisi alınıyor: ${city}`);

            // API URL'ini oluştur ve URL kodlamasını kullan
            const encodedCity = encodeURIComponent(city);
            const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodedCity}&appid=${apiKey}&lang=en&units=metric`;

            console.log(`API URL: ${url}`);

            const response = await fetch(url);

            console.log(`API yanıt durumu: ${response.status}`);

            if (!response.ok) {
                const errorData = await response.json();
                console.error('API Hata detayları:', errorData);
                throw new Error(`Hava durumu verileri alınamadı: ${response.status} ${response.statusText}`);
            }

            const data = await response.json();
            console.log('API yanıtı:', data);

            if (!previewing) updateWeatherUI(data);
            liveWeather = data;
        } catch (error) {
            console.error('Hava durumu hatası:', error);
            liveWeather = null;
            if (!previewing) setDefaultWeather();
        }
    }

    // Varsayılan hava durumu göster
    function setDefaultWeather() {
        weatherDescElement.textContent = 'Weather unavailable';
        delete timeCardElement.dataset.windSpeed;
        delete timeCardElement.dataset.weatherPeriod;
        document.getElementById('weather-portrait').setAttribute('href', initialPortrait);
        delete timeCardElement.dataset.sky;
        weatherDescElement.setAttribute('aria-label', 'Weather unavailable');
        setWeatherBackground('Clear');
    }

    // Console-only tour. Live requests may finish during a preview; keep their latest result.
    function stopPreview() {
        if (!previewing) return;
        clearTimeout(previewTimer);
        previewTimer = null;
        previewing = false;
        delete timeCardElement.dataset.previewTime;
        timeModule.previewTime(null);
        if (liveWeather) updateWeatherUI(liveWeather);
        else if (liveWeather === null) setDefaultWeather();
        else {
            setDefaultWeather();
            weatherDescElement.textContent = 'Loading...';
            weatherDescElement.setAttribute('aria-label', 'Loading...');
        }
    }

    function preview(scene, time = '12:00') {
        const keys = Object.keys(scenes);
        if (scene !== undefined && !keys.includes(scene)) {
            throw new RangeError('Choose ' + keys.join(', '));
        }
        if (typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
            throw new RangeError('Use HH:MM');
        }
        clearTimeout(previewTimer);
        previewing = true;
        const tour = scene === undefined;
        let index = 0;
        function show() {
            const key = tour ? keys[index % keys.length] : scene;
            const [main, id, temp, speed, dayTime, nightTime] = scenes[key];
            const at = tour ? (index < keys.length ? dayTime : nightTime) : time;
            const hour = Number(at.slice(0, 2));
            const night = hour < 7 || hour >= 19;
            timeCardElement.dataset.previewTime = at;
            timeModule.previewTime(at);
            updateWeatherUI({
                weather: [{ main, id, description: key, icon: night ? '01n' : '01d' }],
                main: { temp: temp - (night ? 4 : 0) }, wind: { speed }
            }, key);
            if (tour) {
                index++;
                previewTimer = setTimeout(index === keys.length * 2 ? stopPreview : show, 5000);
            }
        }
        show();
    }

    function portraitCondition(data) {
        const { main, id } = data.weather[0];
        switch (main) {
            case 'Thunderstorm':
            case 'Tornado': return 'firtinali';
            case 'Snow': return 'karli';
            case 'Rain': return 'yagmurlu';
            case 'Drizzle': return 'ciseleyen';
            case 'Fog':
            case 'Mist':
            case 'Haze':
            case 'Smoke':
            case 'Dust':
            case 'Sand':
            case 'Ash': return 'sisli';
            case 'Squall':
            case 'Wind': return 'ruzgarli';
        }
        if (Math.round(data.wind.speed) > 5) return 'ruzgarli';
        if (main === 'Clouds') return id === 804 ? 'kapali' : 'parcali-bulutlu';
        return 'acik';
    }

    // Hava durumu arayüzünü güncelle
    function updateWeatherUI(data, previewSky) {
        const weatherMain = data.weather[0].main;
        const weatherDesc = data.weather[0].description;
        const temp = Math.round(data.main.temp);
        const windSpeed = Math.round(data.wind.speed);
        timeCardElement.dataset.weatherPeriod = String(data.weather[0].icon || '').endsWith('n') ? 'night' : 'day';
        timeCardElement.dataset.windSpeed = String(windSpeed);
        timeCardElement.dataset.sky = previewSky || skyCondition(data);
        const period = timeCardElement.dataset.weatherPeriod === 'night' ? 'aksam' : 'sabah';
        document.getElementById('weather-portrait').setAttribute('href',
            `images/hava/${portraitCondition(data)}-${period}.webp`);

        console.log(`Hava durumu: ${weatherMain}, Açıklama: ${weatherDesc}, Sıcaklık: ${temp}°C, Rüzgar: ${windSpeed} m/s`);

        weatherDescElement.textContent = `${temp}°C - ${windSpeed} m/s`;
        weatherDescElement.setAttribute('aria-label', `${weatherDesc}, ${temp}°C, wind ${windSpeed} m/s`);
        setWeatherBackground(weatherMain);
    }

    function skyCondition(data) {
        const { main, id } = data.weather[0];
        if (main === 'Thunderstorm' || main === 'Tornado') return 'storm';
        if (main === 'Rain') return 'rain';
        if (main === 'Drizzle') return 'drizzle';
        if (main === 'Snow') return 'snow';
        if (['Fog', 'Mist', 'Haze', 'Smoke', 'Dust', 'Sand', 'Ash'].includes(main)) return 'fog';
        if (main === 'Clouds') return id === 804 ? 'overcast' : 'clouds';
        if (main === 'Wind' || main === 'Squall' || Math.round(data.wind.speed) > 5) return 'wind';
        return 'clear';
    }

    // Hava durumuna göre arka plan ayarla
    function setWeatherBackground(weatherMain) {
        // Önce tüm sınıfları temizle
        timeCardElement.classList.remove('weather-clear', 'weather-clouds', 'weather-rain', 'weather-snow', 'weather-thunderstorm', 'weather-fog', 'weather-wind');

        // Hava durumuna göre sınıf ekle
        switch (weatherMain) {
            case 'Clear':
                timeCardElement.classList.add('weather-clear');
                break;
            case 'Clouds':
                timeCardElement.classList.add('weather-clouds');
                break;
            case 'Rain':
            case 'Drizzle':
                timeCardElement.classList.add('weather-rain');
                break;
            case 'Snow':
                timeCardElement.classList.add('weather-snow');
                break;
            case 'Thunderstorm':
                timeCardElement.classList.add('weather-thunderstorm');
                break;
            case 'Fog':
            case 'Mist':
            case 'Haze':
                timeCardElement.classList.add('weather-fog');
                break;
            case 'Wind':
            case 'Squall':
                timeCardElement.classList.add('weather-wind');
                break;
            default:
                timeCardElement.classList.add('weather-clear');
        }
    }

    // Public API
    return {
        init: init,
        preview,
        stopPreview,
        async visitorCondition(location) {
            const lat = location?.latitude, lon = location?.longitude;
            if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return;
            const url = `https://api.openweathermap.org/data/2.5/weather?lat=${lat.toFixed(1)}&lon=${lon.toFixed(1)}&appid=${apiKey}`;
            const response = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' });
            if (response.ok) return (await response.json()).weather?.[0]?.main;
        }
    };

})();
