// Weather App JavaScript
class WeatherApp {
  constructor() {
    this.apiBaseUrl = "https://api.open-meteo.com/v1";
    this.geocodingUrl = "https://geocoding-api.open-meteo.com/v1";
    this.currentCity = null;
    this.weatherData = null;

    this.initializeElements();
    this.bindEvents();
    this.showWelcomeState();
  }

  initializeElements() {
    // Input and buttons
    this.cityInput = document.getElementById("cityInput");
    this.searchBtn = document.getElementById("searchBtn");
    this.retryBtn = document.getElementById("retryBtn");

    // State containers
    this.welcomeState = document.getElementById("welcomeState");
    this.loadingState = document.getElementById("loadingState");
    this.errorState = document.getElementById("errorState");
    this.weatherDisplay = document.getElementById("weatherDisplay");

    // Weather display elements
    this.cityName = document.getElementById("cityName");
    this.currentDate = document.getElementById("currentDate");
    this.currentTemp = document.getElementById("currentTemp");
    this.minTemp = document.getElementById("minTemp");
    this.maxTemp = document.getElementById("maxTemp");
    this.weatherIcon = document.getElementById("weatherIcon");
    this.weatherDescription = document.getElementById("weatherDescription");

    // Weather details
    this.feelsLike = document.getElementById("feelsLike");
    this.humidity = document.getElementById("humidity");
    this.windSpeed = document.getElementById("windSpeed");
    this.visibility = document.getElementById("visibility");
    this.pressure = document.getElementById("pressure");
    this.uvIndex = document.getElementById("uvIndex");

    // Hourly forecast
    this.hourlyContainer = document.getElementById("hourlyContainer");
    this.errorMessage = document.getElementById("errorMessage");
  }

  bindEvents() {
    // Search functionality
    this.searchBtn.addEventListener("click", () => this.handleSearch());
    this.cityInput.addEventListener("keypress", (e) => {
      if (e.key === "Enter") {
        this.handleSearch();
      }
    });

    // Retry button
    this.retryBtn.addEventListener("click", () => this.handleSearch());

    // Input focus for better UX
    this.cityInput.addEventListener("focus", () => {
      this.cityInput.parentElement.classList.add("focused");
    });

    this.cityInput.addEventListener("blur", () => {
      this.cityInput.parentElement.classList.remove("focused");
    });
  }

  async handleSearch() {
    const city = this.cityInput.value.trim();
    if (!city) {
      this.showError("Please enter a city name");
      return;
    }

    this.showLoadingState();

    try {
      // First, get coordinates for the city
      const coordinates = await this.getCityCoordinates(city);
      if (!coordinates) {
        this.showError(
          "City not found. Please check the spelling and try again."
        );
        return;
      }

      // Then get weather data
      const weatherData = await this.getWeatherData(
        coordinates.lat,
        coordinates.lon
      );
      if (!weatherData) {
        this.showError("Unable to fetch weather data. Please try again.");
        return;
      }

      this.currentCity = city;
      this.weatherData = weatherData;
      this.updateWeatherDisplay();
      this.showWeatherDisplay();
    } catch (error) {
      console.error("Error fetching weather data:", error);
      this.showError(
        "Network error. Please check your connection and try again."
      );
    }
  }

  async getCityCoordinates(city) {
    try {
      const response = await fetch(
        `${this.geocodingUrl}/search?name=${encodeURIComponent(
          city
        )}&count=1&language=en&format=json`
      );
      const data = await response.json();

      if (data.results && data.results.length > 0) {
        return {
          lat: data.results[0].latitude,
          lon: data.results[0].longitude,
          name: data.results[0].name,
          country: data.results[0].country,
        };
      }
      return null;
    } catch (error) {
      console.error("Error getting coordinates:", error);
      return null;
    }
  }

  async getWeatherData(lat, lon) {
    try {
      const response = await fetch(
        `${this.apiBaseUrl}/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_direction_10m,pressure_msl,visibility,uv_index&hourly=temperature_2m,weather_code&timezone=auto`
      );

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error("Error fetching weather data:", error);
      return null;
    }
  }

  updateWeatherDisplay() {
    if (!this.weatherData || !this.currentCity) return;

    const current = this.weatherData.current;
    const hourly = this.weatherData.hourly;

    // Helper function to safely round numbers
    const safeRound = (value) => {
      if (
        value === null ||
        value === undefined ||
        isNaN(value) ||
        !isFinite(value)
      ) {
        return 0;
      }
      return Math.round(value);
    };

    // Helper function to safely format values
    const safeFormat = (value, formatter) => {
      if (
        value === null ||
        value === undefined ||
        isNaN(value) ||
        !isFinite(value)
      ) {
        return "--";
      }
      return formatter(value);
    };

    // Update current weather
    this.cityName.textContent = this.currentCity;
    this.currentDate.textContent = this.formatDate(new Date(current.time));
    this.currentTemp.textContent = safeRound(current.temperature_2m);
    this.feelsLike.textContent = `${safeRound(current.apparent_temperature)}°C`;
    this.humidity.textContent = `${safeRound(current.relative_humidity_2m)}%`;
    this.windSpeed.textContent = `${safeRound(current.wind_speed_10m)} km/h`;
    this.visibility.textContent = safeFormat(
      current.visibility,
      (val) => `${(val / 1000).toFixed(1)} km`
    );
    this.pressure.textContent = `${safeRound(current.pressure_msl)} hPa`;
    this.uvIndex.textContent = safeRound(current.uv_index);

    // Update weather icon and description
    const weatherInfo = this.getWeatherInfo(current.weather_code);
    this.weatherIcon.innerHTML = `<i class="${weatherInfo.icon}"></i>`;
    this.weatherDescription.textContent = weatherInfo.description;

    // Update temperature range (from hourly data)
    const todayTemps = this.getTodayTemperatures(hourly);
    this.minTemp.textContent = safeRound(todayTemps.min);
    this.maxTemp.textContent = safeRound(todayTemps.max);

    // Update hourly forecast
    this.updateHourlyForecast(hourly);
  }

  getWeatherInfo(weatherCode) {
    const weatherMap = {
      0: { icon: "fas fa-sun", description: "Clear sky" },
      1: { icon: "fas fa-cloud-sun", description: "Mainly clear" },
      2: { icon: "fas fa-cloud-sun", description: "Partly cloudy" },
      3: { icon: "fas fa-cloud", description: "Overcast" },
      45: { icon: "fas fa-smog", description: "Foggy" },
      48: { icon: "fas fa-smog", description: "Depositing rime fog" },
      51: { icon: "fas fa-cloud-rain", description: "Light drizzle" },
      53: { icon: "fas fa-cloud-rain", description: "Moderate drizzle" },
      55: { icon: "fas fa-cloud-rain", description: "Dense drizzle" },
      56: { icon: "fas fa-cloud-rain", description: "Light freezing drizzle" },
      57: { icon: "fas fa-cloud-rain", description: "Dense freezing drizzle" },
      61: { icon: "fas fa-cloud-showers-heavy", description: "Slight rain" },
      63: { icon: "fas fa-cloud-showers-heavy", description: "Moderate rain" },
      65: { icon: "fas fa-cloud-showers-heavy", description: "Heavy rain" },
      66: {
        icon: "fas fa-cloud-showers-heavy",
        description: "Light freezing rain",
      },
      67: {
        icon: "fas fa-cloud-showers-heavy",
        description: "Heavy freezing rain",
      },
      71: { icon: "fas fa-snowflake", description: "Slight snow fall" },
      73: { icon: "fas fa-snowflake", description: "Moderate snow fall" },
      75: { icon: "fas fa-snowflake", description: "Heavy snow fall" },
      77: { icon: "fas fa-snowflake", description: "Snow grains" },
      80: { icon: "fas fa-cloud-rain", description: "Slight rain showers" },
      81: { icon: "fas fa-cloud-rain", description: "Moderate rain showers" },
      82: { icon: "fas fa-cloud-rain", description: "Violent rain showers" },
      85: { icon: "fas fa-snowflake", description: "Slight snow showers" },
      86: { icon: "fas fa-snowflake", description: "Heavy snow showers" },
      95: { icon: "fas fa-bolt", description: "Thunderstorm" },
      96: { icon: "fas fa-bolt", description: "Thunderstorm with slight hail" },
      99: { icon: "fas fa-bolt", description: "Thunderstorm with heavy hail" },
    };

    return (
      weatherMap[weatherCode] || {
        icon: "fas fa-cloud",
        description: "Unknown",
      }
    );
  }

  getTodayTemperatures(hourly) {
    const today = new Date().toDateString();
    const todayTemps = hourly.temperature_2m.filter((temp, index) => {
      const hourDate = new Date(hourly.time[index]).toDateString();
      return (
        hourDate === today &&
        temp !== null &&
        temp !== undefined &&
        !isNaN(temp)
      );
    });

    // Check if we have valid temperatures
    if (todayTemps.length === 0) {
      return {
        min: 0,
        max: 0,
      };
    }

    const min = Math.min(...todayTemps);
    const max = Math.max(...todayTemps);

    // Check for valid min/max values
    return {
      min: isFinite(min) ? min : 0,
      max: isFinite(max) ? max : 0,
    };
  }

  updateHourlyForecast(hourly) {
    this.hourlyContainer.innerHTML = "";

    // Get next 24 hours
    const now = new Date();
    const next24Hours = [];

    for (let i = 0; i < 24; i++) {
      const hourIndex =
        hourly.time.findIndex((time) => {
          const hourDate = new Date(time);
          return hourDate > now;
        }) + i;

      if (hourIndex < hourly.time.length) {
        next24Hours.push({
          time: hourly.time[hourIndex],
          temp: hourly.temperature_2m[hourIndex],
          weatherCode: hourly.weather_code[hourIndex],
        });
      }
    }

    // Create hourly items
    next24Hours.forEach((hour) => {
      const weatherInfo = this.getWeatherInfo(hour.weatherCode);
      const hourElement = document.createElement("div");
      hourElement.className = "hourly-item";

      // Safely round the temperature
      const safeTemp =
        hour.temp !== null &&
        hour.temp !== undefined &&
        !isNaN(hour.temp) &&
        isFinite(hour.temp)
          ? Math.round(hour.temp)
          : 0;

      hourElement.innerHTML = `
                <div class="hourly-time">${this.formatHour(
                  new Date(hour.time)
                )}</div>
                <div class="hourly-icon">
                    <i class="${weatherInfo.icon}"></i>
                </div>
                <div class="hourly-temp">${safeTemp}°</div>
            `;
      this.hourlyContainer.appendChild(hourElement);
    });
  }

  formatDate(date) {
    const options = {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    };
    return date.toLocaleDateString("en-US", options);
  }

  formatHour(date) {
    return date.toLocaleTimeString("en-US", {
      hour: "numeric",
      hour12: true,
    });
  }

  showWelcomeState() {
    this.hideAllStates();
    this.welcomeState.classList.remove("hidden");
  }

  showLoadingState() {
    this.hideAllStates();
    this.loadingState.classList.remove("hidden");
  }

  showWeatherDisplay() {
    this.hideAllStates();
    this.weatherDisplay.classList.remove("hidden");

    // Add fade-in animation
    this.weatherDisplay.style.opacity = "0";
    this.weatherDisplay.style.transform = "translateY(20px)";

    setTimeout(() => {
      this.weatherDisplay.style.transition = "all 0.5s ease";
      this.weatherDisplay.style.opacity = "1";
      this.weatherDisplay.style.transform = "translateY(0)";
    }, 100);
  }

  showError(message) {
    this.hideAllStates();
    this.errorMessage.textContent = message;
    this.errorState.classList.remove("hidden");
  }

  hideAllStates() {
    this.welcomeState.classList.add("hidden");
    this.loadingState.classList.add("hidden");
    this.errorState.classList.add("hidden");
    this.weatherDisplay.classList.add("hidden");
  }

  // Add some nice animations and interactions
  addAnimations() {
    // Add hover effects to detail cards
    const detailCards = document.querySelectorAll(".detail-card");
    detailCards.forEach((card) => {
      card.addEventListener("mouseenter", () => {
        card.style.transform = "translateY(-8px) scale(1.02)";
      });

      card.addEventListener("mouseleave", () => {
        card.style.transform = "translateY(0) scale(1)";
      });
    });

    // Add smooth scrolling to hourly forecast
    this.hourlyContainer.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.hourlyContainer.scrollLeft += e.deltaY;
    });
  }
}

// Initialize the app when DOM is loaded
document.addEventListener("DOMContentLoaded", () => {
  const weatherApp = new WeatherApp();

  // Add some initial animations after a short delay
  setTimeout(() => {
    weatherApp.addAnimations();
  }, 1000);

  // Add some nice background animation
  const body = document.body;
  let hue = 0;

  setInterval(() => {
    hue = (hue + 0.1) % 360;
    body.style.background = `linear-gradient(135deg, hsl(${hue}, 70%, 60%) 0%, hsl(${
      (hue + 60) % 360
    }, 70%, 50%) 100%)`;
  }, 30000); // Change every 30 seconds
});

// Add some additional utility functions
function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

// Add smooth scrolling for better UX
function smoothScrollTo(element) {
  element.scrollIntoView({
    behavior: "smooth",
    block: "start",
  });
}

// Add keyboard navigation support
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    // Clear search input
    document.getElementById("cityInput").value = "";
    document.getElementById("cityInput").focus();
  }
});
