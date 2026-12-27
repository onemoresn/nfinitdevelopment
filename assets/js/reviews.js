/* Product ratings and customer reviews for the N-FINIT DEVELOPMENT catalog. */
(function () {
  'use strict';

  var CONTACT_EMAIL = 'sm@nfinitdevelopment.com';
  var PRODUCTS = [
    { id: 'cloudlite', name: 'CloudLite', aliases: ['CloudLite'] },
    { id: 'orion', name: 'Orion', aliases: ['Orion'] },
    { id: 'jeopardy', name: 'Jeopardy Employee Engagement App', aliases: ['Jeopardy Employee Engagement App', 'Jeopardy App'] },
    { id: 'mapplot', name: 'Map Plot App', aliases: ['Map Plot App'] },
    { id: 'servicereq', name: 'Service Request App', aliases: ['Service Request App'] },
    { id: 'taekwondo', name: 'Taekwondo Student Management App', aliases: ['Taekwondo Student Management App', 'Taekwondo Mgmt App'] },
    { id: 'photographer', name: 'Photographer Website', aliases: ['Photographer Website', 'Photographer Site'] },
    { id: 'landscaping', name: 'Landscaping Website', aliases: ['Landscaping Website', 'Landscaping Site'] },
    { id: 'steakhouse', name: 'Steakhouse Website', aliases: ['Steakhouse Website', 'Steakhouse Site'] }
  ];

  function productByName(name) {
    var needle = String(name || '').trim();
    for (var i = 0; i < PRODUCTS.length; i++) {
      if (PRODUCTS[i].aliases.indexOf(needle) !== -1) return PRODUCTS[i];
    }
    return null;
  }

  function productById(id) {
    for (var i = 0; i < PRODUCTS.length; i++) {
      if (PRODUCTS[i].id === id) return PRODUCTS[i];
    }
    return null;
  }

  function publishedReviews(list) {
    return (list || []).filter(function (review) {
      return review && productById(review.product) && review.rating >= 1 && review.rating <= 5 && review.name && review.text;
    });
  }

  function summaryFor(reviews, productId) {
    var matched = reviews.filter(function (review) { return review.product === productId; });
    if (!matched.length) return { count: 0, average: 0 };
    var total = matched.reduce(function (sum, review) { return sum + Number(review.rating); }, 0);
    return { count: matched.length, average: total / matched.length };
  }

  function starRow(average, label) {
    var wrap = document.createElement('span');
    wrap.className = 'rating-stars';
    wrap.setAttribute('aria-hidden', 'true');
    for (var i = 1; i <= 5; i++) {
      var star = document.createElement('span');
      star.className = 'rating-star' + (average >= i - 0.25 ? ' is-on' : average >= i - 0.75 ? ' is-half' : '');
      star.textContent = '★';
      wrap.appendChild(star);
    }
    var text = document.createElement('span');
    text.className = 'sr-only';
    text.textContent = label;
    var box = document.createElement('span');
    box.className = 'rating';
    box.appendChild(wrap);
    box.appendChild(text);
    return box;
  }

  function ratingLabel(summary) {
    if (!summary.count) return 'No ratings yet';
    var avg = summary.average.toFixed(1);
    return avg + ' out of 5 from ' + summary.count + (summary.count === 1 ? ' review' : ' reviews');
  }

  function renderRating(host, summary, product) {
    if (!host || host.querySelector('.product-rating')) return;
    var row = document.createElement('a');
    row.className = 'product-rating';
    row.href = 'products.html#reviews';
    row.setAttribute('aria-label', product.name + ': ' + ratingLabel(summary));
    row.appendChild(starRow(summary.average, ratingLabel(summary)));
    var meta = document.createElement('span');
    meta.className = 'product-rating-meta';
    meta.textContent = summary.count ? summary.average.toFixed(1) + ' · ' + summary.count : 'No ratings yet';
    row.appendChild(meta);
    host.appendChild(row);
  }

  function attachCatalogRatings(reviews) {
    document.querySelectorAll('.prod-card').forEach(function (card) {
      var title = card.querySelector('.prod-title');
      var product = title && productByName(title.textContent);
      var head = card.querySelector('.prod-head');
      if (!product || !head) return;
      card.setAttribute('data-product', product.id);
      renderRating(head.parentNode, summaryFor(reviews, product.id), product);
      var rating = card.querySelector('.product-rating');
      if (rating && head.nextSibling !== rating) head.insertAdjacentElement('afterend', rating);
    });

    document.querySelectorAll('.app-chip, .fan-card').forEach(function (chip) {
      var nameEl = chip.querySelector('.chip-name, .fan-meta b');
      var product = nameEl && productByName(nameEl.textContent);
      if (!product) return;
      var host = chip.querySelector('.chip-name, .fan-meta') || chip;
      var parent = host.parentNode;
      if (parent.querySelector('.product-rating')) return;
      var summary = summaryFor(reviews, product.id);
      var row = document.createElement('span');
      row.className = 'product-rating is-compact';
      row.setAttribute('aria-label', product.name + ': ' + ratingLabel(summary));
      row.appendChild(starRow(summary.average, product.name + ': ' + ratingLabel(summary)));
      if (summary.count) {
        var meta = document.createElement('span');
        meta.className = 'product-rating-meta';
        meta.textContent = summary.average.toFixed(1);
        row.appendChild(meta);
      }
      if (host.classList.contains('fan-meta')) host.appendChild(row);
      else host.insertAdjacentElement('afterend', row);
    });
  }

  function renderReviewList(reviews, filterId) {
    var list = document.getElementById('review-list');
    var empty = document.getElementById('review-empty');
    if (!list) return;
    list.innerHTML = '';
    var shown = reviews.filter(function (review) {
      return !filterId || review.product === filterId;
    }).slice().sort(function (a, b) {
      return String(b.date || '').localeCompare(String(a.date || ''));
    });
    if (empty) empty.hidden = shown.length > 0;
    shown.forEach(function (review) {
      var product = productById(review.product);
      var item = document.createElement('article');
      item.className = 'review-card';
      var top = document.createElement('div');
      top.className = 'review-card-top';
      var who = document.createElement('strong');
      who.textContent = review.name;
      var prod = document.createElement('span');
      prod.textContent = product ? product.name : review.product;
      top.appendChild(who);
      top.appendChild(prod);
      item.appendChild(top);
      item.appendChild(starRow(Number(review.rating), Number(review.rating) + ' out of 5'));
      var text = document.createElement('p');
      text.textContent = review.text;
      item.appendChild(text);
      if (review.date) {
        var date = document.createElement('time');
        date.dateTime = review.date;
        date.textContent = review.date;
        item.appendChild(date);
      }
      list.appendChild(item);
    });
  }

  function setFormError(message) {
    var err = document.getElementById('review-error');
    if (!err) return;
    err.textContent = message || '';
    err.hidden = !message;
  }

  function selectedRating() {
    var checked = document.querySelector('input[name="review-rating"]:checked');
    return checked ? Number(checked.value) : 0;
  }

  function initReviewForm(reviews) {
    var form = document.getElementById('review-form');
    var filter = document.getElementById('review-filter');
    if (filter) {
      filter.addEventListener('change', function () {
        renderReviewList(reviews, filter.value);
      });
    }
    if (!form) return;

    var params = new URLSearchParams(location.search);
    if (params.get('review') === 'sent') {
      var success = document.getElementById('review-success');
      if (success) success.hidden = false;
      form.hidden = true;
      history.replaceState(null, '', location.pathname + '#reviews');
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (document.getElementById('review-honey').value) return;

      var productId = document.getElementById('review-product').value;
      var name = document.getElementById('review-name').value.trim();
      var email = document.getElementById('review-email').value.trim();
      var text = document.getElementById('review-text').value.trim();
      var rating = selectedRating();
      var product = productById(productId);

      if (!product) { setFormError('Choose the product you are reviewing.'); return; }
      if (!name) { setFormError('Enter your name.'); return; }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setFormError('Enter a valid email address.'); return; }
      if (!rating) { setFormError('Choose a star rating.'); return; }
      if (text.length < 12) { setFormError('Write a short review of at least 12 characters.'); return; }

      setFormError('');
      var button = document.getElementById('review-submit');
      button.disabled = true;
      button.textContent = 'Sending...';

      function ensureHiddenField(fieldName, value) {
        var input = form.querySelector('input[type="hidden"][name="' + fieldName + '"]');
        if (!input) {
          input = document.createElement('input');
          input.type = 'hidden';
          input.name = fieldName;
          form.appendChild(input);
        }
        input.value = value;
      }

      ensureHiddenField('_subject', '[Product review] ' + product.name + ' · ' + rating + ' stars from ' + name);
      ensureHiddenField('_replyto', email);
      ensureHiddenField('_captcha', 'false');
      ensureHiddenField('_template', 'table');
      ensureHiddenField('_next', location.origin + location.pathname + '?review=sent#reviews');
      ensureHiddenField('product_name', product.name);
      ensureHiddenField('rating', String(rating));

      form.action = 'https://formsubmit.co/' + CONTACT_EMAIL;
      form.method = 'POST';
      if (window.SiteCommandTrack) window.SiteCommandTrack('review_submit', { product: product.id, rating: rating });
      form.submit();
    });
  }

  function fillProductSelect() {
    var select = document.getElementById('review-product');
    var filter = document.getElementById('review-filter');
    PRODUCTS.forEach(function (product) {
      if (select) {
        var option = document.createElement('option');
        option.value = product.id;
        option.textContent = product.name;
        select.appendChild(option);
      }
      if (filter) {
        var filterOption = document.createElement('option');
        filterOption.value = product.id;
        filterOption.textContent = product.name;
        filter.appendChild(filterOption);
      }
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    fillProductSelect();
    fetch('reviews.json', { cache: 'no-store' })
      .then(function (response) { return response.ok ? response.json() : { reviews: [] }; })
      .catch(function () { return { reviews: [] }; })
      .then(function (data) {
        var reviews = publishedReviews(data.reviews);
        attachCatalogRatings(reviews);
        renderReviewList(reviews, '');
        initReviewForm(reviews);
      });
  });
})();
