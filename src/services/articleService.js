'use strict';
const { newId, nowIso } = require('../utils/ids');
const { requireFields, assertEnum, assertLength, paginate } = require('../utils/validation');
const { badRequest, forbidden, notFound } = require('../utils/errors');
const { ARTICLE_STATUSES } = require('../models/constants');
const { isStaff } = require('./ticketService');

const slugify = (title) => title.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);

function createArticleService(store) {
  function visible(user, article) {
    return article.status === 'published' || isStaff(user);
  }
  return {
    list(user, query, pagination) {
      let items = store.articles.filter((a) => visible(user, a));
      if (query.status) { assertEnum(query.status, ARTICLE_STATUSES, 'status'); items = items.filter((a) => a.status === query.status); }
      if (query.categoryId) items = items.filter((a) => a.categoryId === query.categoryId);
      if (query.tag) items = items.filter((a) => a.tags.includes(String(query.tag).toLowerCase()));
      if (query.search) {
        const q = String(query.search).toLowerCase();
        items = items.filter((a) => [a.title, a.body, a.tags.join(' ')].join(' ').toLowerCase().includes(q));
      }
      items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      return paginate(items, pagination);
    },
    get(user, idOrSlug) {
      const article = store.articles.find((a) => a.id === idOrSlug || a.slug === idOrSlug);
      if (!article || !visible(user, article)) throw notFound('Article not found');
      return article;
    },
    create(user, body) {
      if (!isStaff(user)) throw forbidden('Only support staff can write knowledge-base articles');
      requireFields(body, ['title', 'body']);
      assertLength(body.title, 'Title', 5, 140); assertLength(body.body, 'Body', 20, 20000);
      const status = body.status || 'draft';
      assertEnum(status, ARTICLE_STATUSES, 'status');
      if (body.categoryId && !store.categories.some((c) => c.id === body.categoryId)) throw badRequest('Unknown categoryId');
      const slug = slugify(body.title);
      if (store.articles.some((a) => a.slug === slug)) throw badRequest('An article with a similar title already exists');
      const article = {
        id: newId('art'), slug, title: String(body.title).trim(), body: String(body.body).trim(),
        status, categoryId: body.categoryId || null,
        tags: Array.isArray(body.tags) ? body.tags.map((t) => String(t).toLowerCase().trim()).filter(Boolean).slice(0, 10) : [],
        authorId: user.id, createdAt: nowIso(), updatedAt: nowIso(),
      };
      store.articles.push(article);
      return article;
    },
    update(user, id, body) {
      if (!isStaff(user)) throw forbidden('Only support staff can edit articles');
      const article = store.articles.find((a) => a.id === id);
      if (!article) throw notFound('Article not found');
      if (body.title !== undefined) { assertLength(body.title, 'Title', 5, 140); article.title = String(body.title).trim(); }
      if (body.body !== undefined) { assertLength(body.body, 'Body', 20, 20000); article.body = String(body.body).trim(); }
      if (body.status !== undefined) { assertEnum(body.status, ARTICLE_STATUSES, 'status'); article.status = body.status; }
      if (body.tags !== undefined) article.tags = (Array.isArray(body.tags) ? body.tags : []).map((t) => String(t).toLowerCase()).slice(0, 10);
      article.updatedAt = nowIso();
      return article;
    },
    remove(user, id) {
      if (user.role !== 'admin') throw forbidden('Only admins can delete articles');
      const index = store.articles.findIndex((a) => a.id === id);
      if (index === -1) throw notFound('Article not found');
      store.articles.splice(index, 1);
      return { deleted: true };
    },
  };
}
module.exports = { createArticleService, slugify };
