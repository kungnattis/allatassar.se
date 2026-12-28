// allatassar.se/katt/#<token>. The token is after the #, so the browser never sends it to the one who hosts the site.
const { url, key } = document.querySelector('script[data-url]').dataset;
const page = document.getElementById('page');

async function ask(token, phone = false) {
  const response = await fetch(`${url}/functions/v1/lost-page`, {
    method: 'POST',
    headers: { apikey: key, 'content-type': 'application/json' },
    body: JSON.stringify({ token, phone }),
  });
  if (!response.ok) {
    throw new Error(`The page could not be fetched: ${response.status}`);
  }
  return response.json();
}

function show(id) {
  page.replaceChildren(document.getElementById(id).content.cloneNode(true));
}

/** "24 december klockan 21.30" */
function when({ lastSeenOn, lastSeenAt }) {
  const [year, month, day] = lastSeenOn.split('-').map(Number);
  const date = new Date(year, month - 1, day).toLocaleDateString('sv-SE', { day: 'numeric', month: 'long' });
  return lastSeenAt ? `${date} klockan ${lastSeenAt.replace(':', '.')}` : date;
}

function age(months) {
  if (months === null) {
    return '';
  }
  return months >= 12 ? `${Math.floor(months / 12)} år` : months === 1 ? '1 månad' : months ? `${months} månader` : '';
}

/** A row without anything to say is left out. */
function fact(name, text) {
  const value = page.querySelector(`[data-fact=${name}]`);
  if (text) {
    value.textContent = text;
  } else {
    value.parentElement.remove();
  }
}

/** The links to call and text. What cannot be a number is only shown. */
function showPhone(phone) {
  const call = page.querySelector('.call');
  const number = phone.replace(/[^\d+]/g, '');
  if (!/^\+?\d{5,15}$/.test(number)) {
    const text = document.createElement('p');
    text.className = 'call__text';
    text.textContent = `Ring ${phone}`;
    call.replaceChildren(text);
    return;
  }
  const link = (href, text, className) =>
    Object.assign(document.createElement('a'), { href, textContent: text, className });
  call.classList.add('call--shown');
  call.replaceChildren(
    link(`tel:${number}`, `Ring ${phone}`, 'button'),
    link(`sms:${number}`, 'Sms', 'button button--outline'),
  );
  call.firstElementChild.focus();
}

function showPhoto(image, path, alt) {
  image.src = url + path;
  image.alt = alt;
}

function showLost(token, cat) {
  show('lost');
  const them = cat.sex === 'female' ? 'henne' : cat.sex === 'male' ? 'honom' : 'katten';
  document.title = `Har du sett ${cat.name}?`;
  page.querySelector('.top__name').textContent = `${cat.name}?`;
  page.querySelector('[data-fact=seen]').textContent = `${when(cat)}\n${cat.place}`;
  fact('looks', cat.description);
  const about = [cat.sex && (cat.sex === 'female' ? 'Hona' : 'Hane'), age(cat.ageMonths)].filter(Boolean).join(', ');
  fact('about', [about, cat.chipped && 'Chipmärkt'].filter(Boolean).join('. '));
  page.querySelector('.advice').textContent =
    `Ser du ${them}? Spring inte efter, då kan katten bli rädd. Ta gärna en bild och ring direkt.`;

  const [first, second] = cat.photos;
  const photo = page.querySelector('.top__photo');
  const withoutPhoto = () => {
    page.querySelector('.top')?.classList.add('top--plain');
    photo.parentElement.remove();
  };
  if (first) {
    photo.addEventListener('error', withoutPhoto, { once: true });
    showPhoto(photo, first, cat.name);
    if (cat.placement) {
      const { x, y, zoom } = cat.placement;
      photo.style.objectPosition = photo.style.transformOrigin = `${x}% ${y}%`;
      photo.style.transform = `scale(${zoom})`;
    }
  } else {
    withoutPhoto();
  }
  const other = page.querySelector('.second');
  if (second) {
    other.addEventListener('error', () => other.remove(), { once: true });
    showPhoto(other, second, `${cat.name}, en bild till`);
  } else {
    other.remove();
  }

  const button = page.querySelector('.call .button');
  const error = page.querySelector('.call__error');
  button.addEventListener('click', async () => {
    button.disabled = true;
    error.hidden = true;
    try {
      const answer = await ask(token, true);
      if (answer.phone) {
        showPhone(answer.phone);
      } else {
        // It came home, or the link was turned off, while the page was open.
        show(answer.state);
      }
    } catch {
      error.hidden = false;
      button.disabled = false;
    }
  });
}

async function load() {
  const token = location.hash.slice(1);
  try {
    const cat = await ask(token);
    if (cat.state === 'lost') {
      showLost(token, cat);
    } else {
      show(cat.state);
    }
  } catch {
    show('failed');
    page.querySelector('.button').addEventListener('click', load);
  }
}

addEventListener('hashchange', load);
void load();
