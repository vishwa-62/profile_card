"use strict";

const form = document.querySelector("#profile-form");
const generateButton = document.querySelector("#generate-button");
const notification = document.querySelector("#notification");
const previewCard = document.querySelector("#profile-card");
const emptyState = document.querySelector("#empty-state");
const previewActions = document.querySelector("#preview-actions");
const avatar = document.querySelector("#card-avatar");
const avatarFallback = document.querySelector("#avatar-fallback");
const profileApiBase = document.querySelector('meta[name="profile-api-base"]').content.trim().replace(/\/+$/, "");
const profileApiEndpoint = profileApiBase ? `${profileApiBase}/api/profile` : "/api/profile";
const fieldNames = [
  "full_name", "designation", "bio", "image_url", "email",
  "location", "skills", "linkedin_url", "github_url"
];
let notificationTimer;
let generatedProfile;

const socialIcons = {
  linkedin: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2ZM8.34 18H5.67V9.4h2.67ZM7 8.22a1.55 1.55 0 1 1 0-3.1 1.55 1.55 0 0 1 0 3.1ZM18.34 18h-2.67v-4.18c0-1-.02-2.28-1.39-2.28s-1.6 1.09-1.6 2.21V18h-2.67V9.4h2.56v1.18h.04a2.8 2.8 0 0 1 2.51-1.38c2.69 0 3.19 1.77 3.19 4.07Z"/></svg>',
  github: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .9a11.1 11.1 0 0 0-3.51 21.63c.56.1.76-.24.76-.54v-2.07c-3.1.68-3.76-1.32-3.76-1.32-.51-1.29-1.24-1.63-1.24-1.63-1.01-.7.08-.69.08-.69 1.12.08 1.71 1.15 1.71 1.15 1 .1.78 2.29 3.71 1.63.1-.72.39-1.22.7-1.5-2.48-.28-5.09-1.24-5.09-5.52 0-1.22.44-2.21 1.15-2.99-.11-.28-.5-1.42.11-2.95 0 0 .94-.3 3.06 1.14a10.65 10.65 0 0 1 5.57 0c2.12-1.44 3.06-1.14 3.06-1.14.61 1.53.22 2.67.11 2.95.72.78 1.15 1.77 1.15 2.99 0 4.29-2.61 5.24-5.1 5.51.4.35.75 1.03.75 2.08v3.08c0 .3.2.65.77.54A11.1 11.1 0 0 0 12 .9Z"/></svg>'
};

function showNotice(message, isError = false) {
  window.clearTimeout(notificationTimer);
  notification.textContent = message;
  notification.classList.toggle("is-error", isError);
  notification.classList.add("is-visible");
  notificationTimer = window.setTimeout(() => {
    notification.classList.remove("is-visible");
  }, 3600);
}

function clearErrors() {
  fieldNames.forEach((field) => {
    const input = form.elements.namedItem(field);
    const error = document.querySelector(`#error-${field}`);
    input.removeAttribute("aria-invalid");
    if (error) error.textContent = "";
  });
}

function showErrors(errors) {
  let firstInvalidField;
  Object.entries(errors).forEach(([field, message]) => {
    const input = form.elements.namedItem(field);
    const error = document.querySelector(`#error-${field}`);
    if (!input || !error) return;
    input.setAttribute("aria-invalid", "true");
    error.textContent = message;
    firstInvalidField ||= input;
  });
  if (firstInvalidField) firstInvalidField.focus();
}

function getInitials(name) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

function setOptionalText(selector, value) {
  const element = document.querySelector(selector);
  const textElement = element.querySelector("span");
  if (textElement) textElement.textContent = value || "";
  else element.textContent = value || "";
  element.hidden = !value;
}

function setProfileImage(url, name) {
  avatar.hidden = true;
  avatarFallback.textContent = getInitials(name);
  avatarFallback.hidden = false;
  avatar.onerror = () => {
    avatar.onerror = null;
    avatar.removeAttribute("src");
    avatar.hidden = true;
    avatarFallback.hidden = false;
  };
  if (!url) return;
  avatar.onload = () => {
    avatar.hidden = false;
    avatarFallback.hidden = true;
  };
  avatar.src = url;
}

function renderSocialLink(label, url, icon) {
  const link = document.createElement("a");
  link.className = "social-link";
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.setAttribute("aria-label", label);
  link.innerHTML = icon;
  return link;
}

function displayProfile(profile) {
  generatedProfile = profile;
  document.querySelector("#card-name").textContent = profile.full_name;
  document.querySelector("#card-designation").textContent = profile.designation;
  document.querySelector("#card-designation").hidden = !profile.designation;
  setOptionalText("#card-location", profile.location);
  document.querySelector("#card-bio").textContent = profile.bio;
  setOptionalText("#card-email", profile.email);
  setProfileImage(profile.image_url, profile.full_name);

  const skillsContainer = document.querySelector("#card-skills");
  skillsContainer.replaceChildren();
  profile.skills.forEach((skill) => {
    const chip = document.createElement("span");
    chip.className = "skill-chip";
    chip.textContent = skill;
    skillsContainer.append(chip);
  });
  skillsContainer.hidden = profile.skills.length === 0;

  const socialContainer = document.querySelector("#social-links");
  socialContainer.replaceChildren();
  if (profile.linkedin_url) {
    socialContainer.append(renderSocialLink("LinkedIn profile", profile.linkedin_url, socialIcons.linkedin));
  }
  if (profile.github_url) {
    socialContainer.append(renderSocialLink("GitHub profile", profile.github_url, socialIcons.github));
  }

  emptyState.hidden = true;
  previewCard.hidden = false;
  previewActions.hidden = false;
}

function setLoading(isLoading) {
  generateButton.disabled = isLoading;
  document.querySelector("#reset-button").disabled = isLoading;
  generateButton.classList.toggle("is-loading", isLoading);
  generateButton.setAttribute("aria-busy", String(isLoading));
  generateButton.querySelector(".button-label").textContent = isLoading ? "Creating your card..." : "Generate my card";
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearErrors();
  if (!form.reportValidity()) return;

  const profileData = Object.fromEntries(new FormData(form).entries());
  setLoading(true);
  try {
    const response = await fetch(profileApiEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(profileData)
    });
    const result = await response.json();
    if (!response.ok) {
      showErrors(result.errors || {});
      showNotice(result.message || "We couldn't create your profile card.", true);
      return;
    }
    displayProfile(result.profile);
    showNotice("Your profile card is ready to share.");
  } catch (_error) {
    showNotice("Couldn't reach the server. Check your connection and try again.", true);
  } finally {
    setLoading(false);
  }
});

document.querySelector("#bio").addEventListener("input", (event) => {
  document.querySelector("#bio-count").textContent = `${event.target.value.length} / 500`;
});

document.querySelector("#reset-button").addEventListener("click", () => {
  window.setTimeout(() => {
    clearErrors();
    document.querySelector("#bio-count").textContent = "0 / 500";
    previewCard.hidden = true;
    previewActions.hidden = true;
    emptyState.hidden = false;
    generatedProfile = undefined;
    showNotice("The form is ready for a fresh start.");
  }, 0);
});

document.querySelector("#edit-button").addEventListener("click", () => {
  form.elements.namedItem("full_name").focus();
  document.querySelector("#form-title").scrollIntoView({ behavior: "smooth", block: "start" });
});

document.querySelector("#theme-toggle").addEventListener("click", (event) => {
  const root = document.documentElement;
  const isDark = root.dataset.theme !== "dark";
  root.dataset.theme = isDark ? "dark" : "light";
  event.currentTarget.setAttribute("aria-label", `Switch to ${isDark ? "light" : "dark"} mode`);
});

function roundRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
}

function wrapText(context, text, maxWidth) {
  const lines = [];
  text.split(/\s+/).forEach((word) => {
    const currentLine = lines[lines.length - 1];
    const candidate = currentLine ? `${currentLine} ${word}` : word;
    if (currentLine && context.measureText(candidate).width > maxWidth) {
      lines.push(word);
    } else if (currentLine) {
      lines[lines.length - 1] = candidate;
    } else {
      lines.push(word);
    }
  });
  return lines;
}

async function loadExportImage(url) {
  if (!url) return null;
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

async function downloadProfileCard() {
  const profileData = generatedProfile;
  const image = await loadExportImage(profileData.image_url);
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 980;
  const context = canvas.getContext("2d");
  context.fillStyle = "#f4f6fc";
  context.fillRect(0, 0, canvas.width, canvas.height);

  context.shadowColor = "rgba(31, 39, 82, 0.16)";
  context.shadowBlur = 35;
  context.shadowOffsetY = 13;
  roundRect(context, 100, 45, 1000, 890, 28);
  context.fillStyle = "#ffffff";
  context.fill();
  context.shadowColor = "transparent";
  context.shadowBlur = 0;
  context.shadowOffsetY = 0;

  roundRect(context, 100, 45, 1000, 265, 28);
  context.fillStyle = "#6158e8";
  context.fill();
  context.fillRect(100, 180, 1000, 130);
  const gradient = context.createLinearGradient(100, 45, 1100, 310);
  gradient.addColorStop(0, "#504ccc");
  gradient.addColorStop(.58, "#7560e5");
  gradient.addColorStop(1, "#a87be3");
  context.fillStyle = gradient;
  roundRect(context, 100, 45, 1000, 265, 28);
  context.fill();
  context.fillRect(100, 180, 1000, 130);

  context.beginPath();
  context.arc(860, 110, 150, 0, Math.PI * 2);
  context.strokeStyle = "rgba(255,255,255,.18)";
  context.lineWidth = 2;
  context.stroke();
  context.beginPath();
  context.arc(330, 290, 115, 0, Math.PI * 2);
  context.stroke();

  const centerX = 600;
  const avatarY = 290;
  context.beginPath();
  context.arc(centerX, avatarY, 94, 0, Math.PI * 2);
  context.fillStyle = "#ffffff";
  context.fill();
  context.save();
  context.beginPath();
  context.arc(centerX, avatarY, 84, 0, Math.PI * 2);
  context.clip();
  if (image) {
    context.drawImage(image, centerX - 84, avatarY - 84, 168, 168);
  } else {
    const avatarGradient = context.createLinearGradient(centerX - 80, avatarY - 80, centerX + 80, avatarY + 80);
    avatarGradient.addColorStop(0, "#e7e4ff");
    avatarGradient.addColorStop(1, "#dceeff");
    context.fillStyle = avatarGradient;
    context.fillRect(centerX - 84, avatarY - 84, 168, 168);
    context.fillStyle = "#6558d7";
    context.font = "800 54px Manrope, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(getInitials(profileData.full_name), centerX, avatarY);
  }
  context.restore();

  context.fillStyle = "#1c2240";
  context.textAlign = "center";
  context.textBaseline = "alphabetic";
  context.font = "800 42px Manrope, sans-serif";
  context.fillText(profileData.full_name, centerX, 435, 880);
  let cursorY = 474;
  if (profileData.designation) {
    context.fillStyle = "#6158e8";
    context.font = "600 21px 'DM Sans', sans-serif";
    context.fillText(profileData.designation, centerX, cursorY, 850);
    cursorY += 34;
  }
  if (profileData.location) {
    context.fillStyle = "#68718c";
    context.font = "500 18px 'DM Sans', sans-serif";
    context.fillText(profileData.location, centerX, cursorY, 850);
    cursorY += 32;
  }

  context.fillStyle = "#66708c";
  context.font = "400 19px 'DM Sans', sans-serif";
  const bioLines = wrapText(context, profileData.bio, 790).slice(0, 3);
  bioLines.forEach((line, index) => context.fillText(line, centerX, cursorY + index * 30, 850));
  cursorY += bioLines.length * 30 + 13;

  const skills = profileData.skills;
  context.font = "600 15px 'DM Sans', sans-serif";
  const chipGap = 11;
  const skillRows = [];
  skills.forEach((skill) => {
    const width = Math.min(context.measureText(skill).width + 32, 820);
    let row = skillRows[skillRows.length - 1];
    if (!row || (row.width + chipGap + width > 820)) {
      row = { chips: [], width: 0 };
      skillRows.push(row);
    }
    row.chips.push({ skill, width });
    row.width += width + (row.chips.length > 1 ? chipGap : 0);
  });
  skillRows.forEach((row, rowIndex) => {
    let chipX = centerX - row.width / 2;
    const chipY = cursorY + rowIndex * 45;
    row.chips.forEach(({ skill, width }) => {
      roundRect(context, chipX, chipY, width, 34, 17);
      context.fillStyle = "#eeedff";
      context.fill();
      context.fillStyle = "#6158e8";
      context.fillText(skill, chipX + width / 2, chipY + 22);
      chipX += width + chipGap;
    });
  });
  cursorY += skillRows.length ? skillRows.length * 45 + 15 : 18;

  context.beginPath();
  context.moveTo(190, cursorY);
  context.lineTo(1010, cursorY);
  context.strokeStyle = "#e9ebf3";
  context.lineWidth = 2;
  context.stroke();
  context.fillStyle = "#66708c";
  context.font = "500 16px 'DM Sans', sans-serif";
  const footer = [profileData.email, profileData.linkedin_url, profileData.github_url].filter(Boolean).join("   ·   ");
  context.fillText(footer || "VirtualWorks · Profile Card", centerX, cursorY + 38, 830);

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Unable to export the profile card.");
  const objectUrl = URL.createObjectURL(blob);
  const downloadLink = document.createElement("a");
  downloadLink.href = objectUrl;
  downloadLink.download = `${profileData.full_name.trim().replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "profile"}-card.png`;
  downloadLink.click();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

document.querySelector("#download-button").addEventListener("click", async () => {
  const button = document.querySelector("#download-button");
  button.disabled = true;
  try {
    await downloadProfileCard();
    showNotice("Your PNG profile card has been downloaded.");
  } catch (_error) {
    showNotice("Couldn't export your card. Please try again.", true);
  } finally {
    button.disabled = false;
  }
});

document.querySelector("#theme-toggle").setAttribute(
  "aria-label",
  `Switch to ${document.documentElement.dataset.theme === "dark" ? "light" : "dark"} mode`
);
