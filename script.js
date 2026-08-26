// Keep the partner directory as data so filters and cards stay easy to update.
const partners = [
  { name: 'Seattle Public Utilities', type: 'Curbside', filters: ['All', 'Curbside'], note: 'Start here for city recycling guidance and the “What Does It Go?” lookup tool.', accepted: 'Accepted: City-specific recycling and disposal guidance', url: 'https://www.seattle.gov/utilities/your-services/collection-and-disposal/where-does-it-go' },
  { name: 'E-Cycle Washington', type: 'E-waste', filters: ['All', 'E-waste'], note: 'A state program for covered electronics. Find a nearby drop-off location before you go.', accepted: 'Accepted: TVs, computers, laptops, monitors, tablets, e-readers', url: 'https://ecyclewa.org/' },
  { name: 'Evergreen Goodwill', type: 'Reuse', filters: ['All', 'Reuse', 'Textiles'], note: 'Donations help extend the life of useful goods and support local job training.', accepted: 'Accepted: Clean clothing, shoes, books, household goods, selected electronics', url: 'https://evergreengoodwill.org/locations/?_location_categories=donation-center' },
  { name: 'Seattle ReCreative', type: 'Reuse', filters: ['All', 'Reuse', 'Textiles', 'Home materials'], note: 'Appointment approval is required. Submit materials for review before visiting.', accepted: 'Accepted: Selected reusable craft, fabric, paper, small household materials', url: 'https://www.seattlerecreative.org/material-donations' },
  { name: 'Habitat for Humanity ReStore', type: 'Home materials', filters: ['All', 'Reuse', 'Home materials'], note: 'Call ahead for large donations and confirm that paint is eligible and labeled.', accepted: 'Accepted: Reusable building materials, tools, working appliances, eligible labeled paint', url: 'https://www.habitatskc.org/store/donate-goods/' },
  { name: 'Seattle Household Hazardous Waste', type: 'Hazardous waste', filters: ['All', 'Hazardous waste'], note: 'Check current facility rules and hours before transporting anything hazardous.', accepted: 'Accepted: Approved household hazardous waste', url: 'https://www.seattle.gov/utilities/your-services/collection-and-disposal/garbage/hazardous-waste-items/where-to-dispose-of-hazardous-waste' }
];

// Render the filter controls and the current set of official partner cards.
const filterRow = document.getElementById('filterRow');
const partnerGrid = document.getElementById('partnerGrid');
const filterNames = ['All', 'Curbside', 'E-waste', 'Reuse', 'Textiles', 'Home materials', 'Hazardous waste'];
let activeFilter = 'All';

function renderFilters() {
  filterRow.innerHTML = filterNames.map((filter) => `<button class="filter-button ${filter === activeFilter ? 'active' : ''}" type="button" data-filter="${filter}">${filter}</button>`).join('');
  filterRow.querySelectorAll('.filter-button').forEach((button) => {
    button.addEventListener('click', () => {
      activeFilter = button.dataset.filter;
      renderFilters();
      renderPartners();
    });
  });
}

function renderPartners() {
  const visiblePartners = partners.filter((partner) => partner.filters.includes(activeFilter));
  partnerGrid.innerHTML = visiblePartners.map((partner) => `
    <article class="partner-card">
      <span class="partner-type">${partner.type}</span>
      <h3>${partner.name}</h3>
      <p>${partner.note}</p>
      <p class="accepted">${partner.accepted}</p>
      <a href="${partner.url}" target="_blank" rel="noopener noreferrer">Visit official site ↗</a>
    </article>`).join('');
}

// Load MobileNet in the browser and make the image input available only when ready.
let model = null;
const imageUpload = document.getElementById('imageUpload');
const modelStatus = document.getElementById('modelStatus');
const modelDot = document.getElementById('modelDot');

async function loadModel() {
  try {
    model = await mobilenet.load();
    imageUpload.disabled = false;
    modelStatus.textContent = 'Visual model ready. Upload a photo.';
    modelDot.classList.add('ready');
  } catch (error) {
    modelStatus.textContent = `Model failed to load: ${error.message}`;
    console.error('MobileNet failed to load:', error);
  }
}

// Translate visual labels into cautious, broad waste guidance categories.
const guidanceRules = [
  { category: 'Recycle', symbol: '♻', labels: ['bottle', 'can', 'carton', 'tin', 'newspaper'] },
  { category: 'Compost', symbol: '✿', labels: ['banana', 'apple', 'orange', 'lemon', 'mushroom', 'broccoli'] },
  { category: 'Reuse/Donate', symbol: '↻', labels: ['shirt', 'sweater', 'jersey', 'jeans', 'book', 'backpack', 'toy'] }
];

function getGuidance(prediction) {
  const label = prediction.className.toLowerCase();
  const match = guidanceRules.find((rule) => rule.labels.some((keyword) => label.includes(keyword)));
  return match && prediction.probability >= 0.58 ? match : { category: 'Check Locally', symbol: '?' };
}

// Update the result card with a live model prediction and a confidence reading.
const resultKicker = document.getElementById('resultKicker');
const resultBadge = document.getElementById('resultBadge');
const resultSymbol = document.getElementById('resultSymbol');
const resultTitle = document.getElementById('resultTitle');
const resultText = document.getElementById('resultText');
const confidenceValue = document.getElementById('confidenceValue');
const confidenceBar = document.getElementById('confidenceBar');

function showResult(guidance, confidence, label, isDemo = false) {
  resultKicker.textContent = isDemo ? 'Prepared example' : 'Live field note';
  resultBadge.textContent = isDemo ? 'Demo' : guidance.category;
  resultSymbol.textContent = guidance.symbol;
  resultTitle.textContent = guidance.category;
  resultText.textContent = isDemo ? `${label}. This prepared example demonstrates a possible next move, not a live AI result.` : `AI saw: ${label}. Treat this as guidance only, then verify what your city accepts.`;
  confidenceValue.textContent = confidence === null ? 'Demo' : `${Math.round(confidence * 100)}%`;
  confidenceBar.style.width = confidence === null ? '48%' : `${Math.round(confidence * 100)}%`;
}

// Preview uploads, run recognition, and fall back to local-check guidance when uncertain.
const previewWrap = document.getElementById('previewWrap');
const imagePreview = document.getElementById('imagePreview');
const uploadTitle = document.getElementById('uploadTitle');
const uploadHint = document.getElementById('uploadHint');

imageUpload.addEventListener('change', async (event) => {
  const file = event.target.files[0];
  if (!file || !model) return;
  const imageUrl = URL.createObjectURL(file);
  imagePreview.src = imageUrl;
  previewWrap.hidden = false;
  uploadTitle.textContent = 'Reading your item...';
  uploadHint.textContent = 'The model is looking at the image in your browser';
  resultKicker.textContent = 'One moment';
  resultBadge.textContent = 'Scanning';
  resultTitle.textContent = 'Looking closely.';
  resultText.textContent = 'This may take a few seconds on the first scan while your browser warms up the model.';
  confidenceValue.textContent = '—';
  confidenceBar.style.width = '12%';

  try {
    await new Promise((resolve, reject) => {
      imagePreview.onload = resolve;
      imagePreview.onerror = () => reject(new Error('The selected image could not be loaded.'));
    });
    const predictions = await model.classify(imagePreview);
    const bestPrediction = predictions[0];
    if (!bestPrediction) throw new Error('MobileNet returned no predictions for this image.');
    const guidance = getGuidance(bestPrediction);
    showResult(guidance, bestPrediction.probability, bestPrediction.className);
    recordChoice();
  } catch (error) {
    modelStatus.textContent = `Image analysis failed: ${error.message}`;
    showResult({ category: 'Check Locally', symbol: '?' }, 0, 'Analysis could not be completed');
    console.error('MobileNet classification failed:', error);
  } finally {
    URL.revokeObjectURL(imageUrl);
    uploadTitle.textContent = 'Photo added';
    uploadHint.textContent = 'Choose another image to scan again';
  }
});

// Let the user clear the current image without refreshing the page.
document.getElementById('clearImage').addEventListener('click', () => {
  imageUpload.value = '';
  previewWrap.hidden = true;
  uploadTitle.textContent = 'Add a photo';
  uploadHint.textContent = 'JPG, PNG, or WEBP · one item works best';
  resultKicker.textContent = 'Your field note';
  resultBadge.textContent = 'Waiting';
  resultSymbol.textContent = '✦';
  resultTitle.textContent = 'Ready when you are.';
  resultText.textContent = 'Choose an image to get a visual suggestion. This is guidance, not a city rulebook.';
  confidenceValue.textContent = '—';
  confidenceBar.style.width = '0';
});

// Display prepared demonstrations so beginners can explore the interface without a photo.
const demos = {
  bottle: { guidance: { category: 'Recycle', symbol: '♻' }, label: 'Clean plastic bottle', confidence: null },
  banana: { guidance: { category: 'Compost', symbol: '✿' }, label: 'Banana peel', confidence: null },
  shirt: { guidance: { category: 'Reuse / Donate', symbol: '↻' }, label: 'Old shirt', confidence: null }
};
document.querySelectorAll('[data-demo]').forEach((button) => {
  button.addEventListener('click', () => {
    const demo = demos[button.dataset.demo];
    showResult(demo.guidance, demo.confidence, demo.label, true);
    recordChoice();
    document.getElementById('scanner').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
});

// Keep a small impact count on this device only; no account or database is involved.
const impactCount = document.getElementById('impactCount');
function recordChoice() {
  const currentCount = Number(localStorage.getItem('sortsmartChoices') || 0) + 1;
  localStorage.setItem('sortsmartChoices', String(currentCount));
  impactCount.textContent = currentCount;
}
impactCount.textContent = localStorage.getItem('sortsmartChoices') || '0';

// Start the directory and model as soon as the page is ready.
renderFilters();
renderPartners();
loadModel();
