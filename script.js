const mentorGrid = document.getElementById("mentorGrid");
const mentorCardTemplate = document.getElementById("mentorCardTemplate");
const searchInput = document.getElementById("searchInput");
const departmentFilter = document.getElementById("departmentFilter");
const fieldFilter = document.getElementById("fieldFilter");
const undergradFilter = document.getElementById("undergradFilter");
const clearFiltersButton = document.getElementById("clearFilters");
const favoritesToggle = document.getElementById("favoritesToggle");
const resultsSummary = document.getElementById("resultsSummary");
const activeFilters = document.getElementById("activeFilters");
const emptyState = document.getElementById("emptyState");

const mentorCount = document.getElementById("mentorCount");
const collegeCount = document.getElementById("collegeCount");
const undergradCount = document.getElementById("undergradCount");

const FAVORITES_STORAGE_KEY = "fsu-research-mentor-favorites";

const state = {
  mentors: [],
  favorites: loadFavorites(),
  showFavoritesOnly: false
};

// Load the mentor data when the page starts.
document.addEventListener("DOMContentLoaded", async () => {
  await loadMentors();
  attachEventListeners();
});

async function loadMentors() {
  try {
    const response = await fetch("mentors.json");

    if (!response.ok) {
      throw new Error("Could not load mentor data.");
    }

    state.mentors = await response.json();
    populateFilters(state.mentors);
    updateStats(state.mentors);
    renderMentors();
  } catch (error) {
    resultsSummary.textContent = "There was a problem loading the mentor database.";
    emptyState.hidden = false;
    emptyState.querySelector("h3").textContent = "Mentor data could not be loaded.";
    emptyState.querySelector("p").textContent = "Make sure you are running the site from a local web server so the browser can fetch mentors.json.";
    console.error(error);
  }
}

function attachEventListeners() {
  searchInput.addEventListener("input", renderMentors);
  departmentFilter.addEventListener("change", renderMentors);
  fieldFilter.addEventListener("change", renderMentors);
  undergradFilter.addEventListener("change", renderMentors);

  clearFiltersButton.addEventListener("click", () => {
    searchInput.value = "";
    departmentFilter.value = "all";
    fieldFilter.value = "all";
    undergradFilter.checked = false;
    state.showFavoritesOnly = false;
    favoritesToggle.classList.remove("active");
    favoritesToggle.setAttribute("aria-pressed", "false");
    favoritesToggle.textContent = "View Favorites";
    renderMentors();
  });

  favoritesToggle.addEventListener("click", () => {
    state.showFavoritesOnly = !state.showFavoritesOnly;
    favoritesToggle.classList.toggle("active", state.showFavoritesOnly);
    favoritesToggle.setAttribute("aria-pressed", String(state.showFavoritesOnly));
    favoritesToggle.textContent = state.showFavoritesOnly ? "Showing Favorites" : "View Favorites";
    renderMentors();
  });
}

function populateFilters(mentors) {
  const departmentOptions = [...new Set(
    mentors.map((mentor) => `${mentor.college} - ${mentor.department}`)
  )].sort();

  const fieldOptions = [...new Set(
    mentors.map((mentor) => mentor.fieldOfStudy)
  )].sort();

  addOptionsToSelect(departmentFilter, departmentOptions);
  addOptionsToSelect(fieldFilter, fieldOptions);
}

function addOptionsToSelect(selectElement, options) {
  options.forEach((option) => {
    const element = document.createElement("option");
    element.value = option;
    element.textContent = option;
    selectElement.appendChild(element);
  });
}

function renderMentors() {
  const filteredMentors = getFilteredMentors();
  mentorGrid.innerHTML = "";
  activeFilters.innerHTML = "";

  updateSummary(filteredMentors);
  renderActiveFilterChips();

  if (filteredMentors.length === 0) {
    emptyState.hidden = false;
    return;
  }

  emptyState.hidden = true;

  filteredMentors.forEach((mentor) => {
    const card = buildMentorCard(mentor);
    mentorGrid.appendChild(card);
  });
}

function getFilteredMentors() {
  const searchTerm = searchInput.value.trim().toLowerCase();
  const selectedDepartment = departmentFilter.value;
  const selectedField = fieldFilter.value;
  const onlyUndergrad = undergradFilter.checked;

  return state.mentors.filter((mentor) => {
    const matchesSearch = [
      mentor.name,
      mentor.department,
      mentor.college,
      mentor.fieldOfStudy,
      mentor.researchInterests.join(" ")
    ]
      .join(" ")
      .toLowerCase()
      .includes(searchTerm);

    const matchesDepartment =
      selectedDepartment === "all" ||
      `${mentor.college} - ${mentor.department}` === selectedDepartment;

    const matchesField =
      selectedField === "all" || mentor.fieldOfStudy === selectedField;

    const matchesUndergrad =
      !onlyUndergrad || mentor.acceptingUndergraduates;

    const matchesFavorites =
      !state.showFavoritesOnly || state.favorites.includes(mentor.id);

    return (
      matchesSearch &&
      matchesDepartment &&
      matchesField &&
      matchesUndergrad &&
      matchesFavorites
    );
  });
}

function buildMentorCard(mentor) {
  const cardFragment = mentorCardTemplate.content.cloneNode(true);
  const article = cardFragment.querySelector(".mentor-card");
  const name = cardFragment.querySelector(".mentor-name");
  const department = cardFragment.querySelector(".mentor-department");
  const college = cardFragment.querySelector(".mentor-college");
  const interests = cardFragment.querySelector(".mentor-interests");
  const email = cardFragment.querySelector(".mentor-email");
  const website = cardFragment.querySelector(".mentor-website");
  const status = cardFragment.querySelector(".mentor-status");
  const fieldPill = cardFragment.querySelector(".field-pill");
  const badgeContainer = cardFragment.querySelector(".mentor-badges");
  const favoriteButton = cardFragment.querySelector(".favorite-button");
  const copyButton = cardFragment.querySelector(".copy-button");

  name.textContent = mentor.name;
  department.textContent = mentor.department;
  college.textContent = mentor.college;
  fieldPill.textContent = mentor.fieldOfStudy;
  interests.textContent = mentor.researchInterests.join(", ");
  email.textContent = mentor.email;
  website.href = mentor.website;
  website.textContent = "Visit Lab or Faculty Page";

  mentor.researchCategories.forEach((category) => {
    const badge = document.createElement("span");
    const slug = category.toLowerCase().replace(/\s+/g, "-");
    badge.className = `category-badge badge-${slug}`;
    badge.textContent = category;
    badgeContainer.appendChild(badge);
  });

  if (mentor.acceptingUndergraduates) {
    status.textContent = "Accepting undergraduates";
    status.classList.add("accepting");
  } else {
    status.textContent = "Not currently listed as accepting undergraduates";
    status.classList.add("not-accepting");
  }

  updateFavoriteButton(favoriteButton, mentor.id);

  favoriteButton.addEventListener("click", () => {
    toggleFavorite(mentor.id);
    updateFavoriteButton(favoriteButton, mentor.id);

    if (state.showFavoritesOnly) {
      renderMentors();
    }
  });

  copyButton.addEventListener("click", async () => {
    const emailTemplate = buildEmailTemplate(mentor);

    try {
      await navigator.clipboard.writeText(emailTemplate);
      copyButton.textContent = "Email Copied";
      window.setTimeout(() => {
        copyButton.textContent = "Copy Email";
      }, 1800);
    } catch (error) {
      console.error("Clipboard copy failed:", error);
      copyButton.textContent = "Copy Failed";
      window.setTimeout(() => {
        copyButton.textContent = "Copy Email";
      }, 1800);
    }
  });

  article.dataset.id = mentor.id;
  return cardFragment;
}

function buildEmailTemplate(mentor) {
  return `Subject: Interest in Research Opportunities\n\nDear ${mentor.name},\n\nMy name is [Your Name], and I am a student at Florida State University interested in ${mentor.researchInterests[0].toLowerCase()}. I came across your work through the ${mentor.department} and would love to learn more about your research.\n\nIf you are available, I would be grateful for the chance to ask about possible research or volunteer opportunities in your group.\n\nThank you for your time and consideration.\n\nSincerely,\n[Your Name]\n[Your Major]\n[Your FSU Email]`;
}

function updateFavoriteButton(button, mentorId) {
  const isSaved = state.favorites.includes(mentorId);
  button.textContent = isSaved ? "Saved to Favorites" : "Save Favorite";
  button.classList.toggle("saved", isSaved);
}

function toggleFavorite(mentorId) {
  if (state.favorites.includes(mentorId)) {
    state.favorites = state.favorites.filter((id) => id !== mentorId);
  } else {
    state.favorites = [...state.favorites, mentorId];
  }

  localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(state.favorites));
}

function loadFavorites() {
  const storedFavorites = localStorage.getItem(FAVORITES_STORAGE_KEY);

  if (!storedFavorites) {
    return [];
  }

  try {
    return JSON.parse(storedFavorites);
  } catch (error) {
    console.error("Favorites could not be parsed:", error);
    return [];
  }
}

function updateSummary(filteredMentors) {
  const baseSummary = `${filteredMentors.length} mentor${filteredMentors.length === 1 ? "" : "s"} found`;
  resultsSummary.textContent = state.showFavoritesOnly
    ? `${baseSummary} in Favorites`
    : baseSummary;
}

function renderActiveFilterChips() {
  const chips = [];

  if (searchInput.value.trim()) {
    chips.push(`Search: ${searchInput.value.trim()}`);
  }

  if (departmentFilter.value !== "all") {
    chips.push(`Department: ${departmentFilter.value}`);
  }

  if (fieldFilter.value !== "all") {
    chips.push(`Field: ${fieldFilter.value}`);
  }

  if (undergradFilter.checked) {
    chips.push("Accepting undergraduates");
  }

  if (state.showFavoritesOnly) {
    chips.push("Favorites only");
  }

  chips.forEach((chipText) => {
    const chip = document.createElement("span");
    chip.className = "filter-chip";
    chip.textContent = chipText;
    activeFilters.appendChild(chip);
  });
}

function updateStats(mentors) {
  mentorCount.textContent = mentors.length;
  collegeCount.textContent = new Set(mentors.map((mentor) => mentor.college)).size;
  undergradCount.textContent = mentors.filter((mentor) => mentor.acceptingUndergraduates).length;
}
