import mongoose from 'mongoose';
import { Category } from '../models/Category.js';
import { Location } from '../models/Location.js';
import { Route } from '../models/Route.js';
import { Variant } from '../models/Variant.js';
import { Guide } from '../models/Guide.js';
import { User } from '../models/User.js';

const published = { deletedAt: null, isActive: true, status: 'published' };
const imageArray = (field = '$url_image') => ({
  $cond: [
    { $isArray: field }, field,
    { $cond: [{ $eq: [{ $type: field }, 'string'] }, [field], []] }
  ]
});
const categoryFields = { _id: 1, name: 1, slug: 1, description: 1, url_image: imageArray() };
const locationFields = {
  _id: 1, name: 1, slug: 1, description: 1, city: 1, region: 1, country: 1,
  meetingPoint: 1, latitude: 1, longitude: 1, url_image: imageArray()
};
const variantFields = {
  _id: 1, name: 1, slug: 1, description: 1, sku: 1, price: 1, currency: 1,
  capacity: 1, minimumAge: 1, includesTransport: 1, url_image: imageArray(),
  distanceKm: { $ifNull: ['$distanceKm', '$$routeDistance'] },
  difficulty: { $ifNull: ['$difficulty', '$$routeDifficulty'] },
  durationMinutes: { $ifNull: ['$durationMinutes', '$$routeDuration'] }
};
const sortFields = {
  newest: { createdAt: -1, _id: -1 },
  price_asc: { minPrice: 1, _id: 1 },
  price_desc: { minPrice: -1, _id: 1 },
  distance_asc: { distanceKm: 1, _id: 1 },
  distance_desc: { distanceKm: -1, _id: 1 },
  title: { title: 1, _id: 1 }
};
const objectId = (id) => new mongoose.Types.ObjectId(id);
const decimal = (value) => mongoose.Types.Decimal128.fromString(value);

function range(minimum, maximum, convert = (value) => value) {
  return {
    ...(minimum !== undefined ? { $gte: convert(minimum) } : {}),
    ...(maximum !== undefined ? { $lte: convert(maximum) } : {})
  };
}

function publishedRelation(model, field, alias, projection, optional = false) {
  return [
    { $lookup: {
      from: model.collection.name, let: { reference: '$' + field },
      pipeline: [
        { $match: { ...published, $expr: { $eq: ['$_id', '$$reference'] } } },
        { $project: projection }
      ],
      as: alias
    } },
    { $unwind: { path: '$' + alias, preserveNullAndEmptyArrays: optional } }
  ];
}

function variantPriceMatch(filters) {
  if (filters.minPrice === undefined && filters.maxPrice === undefined) return [];
  return [{ $match: { shopVariants: {
    $elemMatch: { price: range(filters.minPrice, filters.maxPrice, decimal) }
  } } }];
}

// Las consultas se construyen con campos permitidos, nunca con objetos req.query.
function productPipeline(filters, selector = {}) {
  const match = { deletedAt: null, isActive: true, status: 'programado', ...selector };
  if (filters.q) {
    // Búsqueda literal: los caracteres del usuario nunca se interpretan como regex.
    const text = filters.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    match.$or = ['title', 'description', 'location'].map((field) => ({ [field]: { $regex: text, $options: 'i' } }));
  }
  if (filters.categoryId) match.categoryId = objectId(filters.categoryId);
  if (filters.locationId) match.locationId = objectId(filters.locationId);
  if (filters.minDistance !== undefined || filters.maxDistance !== undefined) {
    match.distanceKm = range(filters.minDistance, filters.maxDistance);
  }
  const pipeline = [
    { $match: match },
    ...publishedRelation(Category, 'categoryId', 'shopCategory', categoryFields),
    ...publishedRelation(Location, 'locationId', 'shopLocation', locationFields, true),
    // Conservar rutas antiguas con ubicación textual, pero ocultar referencias no publicables.
    { $match: { $or: [{ locationId: null }, { 'shopLocation._id': { $exists: true } }] } },
    { $lookup: {
      from: Variant.collection.name, let: { routeId: '$_id', routeDistance: '$distanceKm', routeDifficulty: '$difficulty', routeDuration: '$durationMinutes' },
      pipeline: [
        { $match: {
          deletedAt: null, isActive: true, status: 'available', capacity: { $gt: 0 },
          currency: filters.currency, $expr: { $eq: ['$routeId', '$$routeId'] }
        } },
        { $sort: { price: 1, _id: 1 } },
        { $project: variantFields }
      ],
      as: 'shopVariants'
    } },
    { $match: { 'shopVariants.0': { $exists: true } } }
  ];
  // Ambos límites deben cumplirse en UNA variante, no en variantes distintas.
  pipeline.push(...variantPriceMatch(filters));
  pipeline.push({ $set: {
    minPrice: { $min: '$shopVariants.price' },
    maxPrice: { $max: '$shopVariants.price' },
    variantCount: { $size: '$shopVariants' }
  } });
  return pipeline;
}

const productFields = (currency) => ({
  _id: 1, title: 1, slug: 1, description: 1, location: 1, distanceKm: 1,
  difficulty: 1, durationMinutes: 1, startAt: 1, status: 1, url_image: imageArray(),
  categoryId: '$shopCategory', locationId: { $ifNull: ['$shopLocation', null] },
  minPrice: { $toString: '$minPrice' }, maxPrice: { $toString: '$maxPrice' },
  currency: { $literal: currency }, variantCount: 1
});

async function findProduct(selector, filters) {
  const [product] = await Route.aggregate([
    ...productPipeline(filters, selector),
    { $project: {
      ...productFields(filters.currency),
      minParticipants: 1, maxParticipants: 1, recommendedEquipment: 1,
      variants: { $map: {
        input: '$shopVariants', as: 'variant',
        in: {
          ...Object.fromEntries(Object.keys(variantFields).map((field) => [field, '$$variant.' + field])),
          price: { $toString: '$$variant.price' }
        }
      } }
    } }
  ]);
  return product || null;
}

export const shopRepository = {
  async findHome() {
    const [categories, locations, guides] = await Promise.all([
      shopRepository.findCategories(),
      Location.aggregate([
        { $match: published }, { $project: locationFields }, { $sort: { name: 1, _id: 1 } }
      ]),
      Guide.aggregate([
        { $match: { deletedAt: null, isActive: true, status: 'available' } },
        { $lookup: {
          from: User.collection.name, let: { accountId: '$userId' },
          pipeline: [
            { $match: { deletedAt: null, isActive: true, status: 'enabled', $expr: { $eq: ['$_id', '$$accountId'] } } },
            { $project: { _id: 1 } }
          ],
          as: 'account'
        } },
        { $match: { 'account.0': { $exists: true } } },
        // Solo información pública: nunca datos de contacto, licencia o cuenta.
        { $project: { _id: 1, name: 1, slug: 1, description: 1, specialty: 1, url_image: imageArray() } },
        { $sort: { name: 1, _id: 1 } }
      ])
    ]);
    return { categories, locations, guides };
  },

  findCategories: () => Category.aggregate([
    { $match: published }, { $project: categoryFields }, { $sort: { name: 1, _id: 1 } }
  ]),

  findLocations: (filters) => Route.aggregate([
    ...productPipeline(filters),
    { $match: { 'shopLocation._id': { $exists: true } } },
    { $group: { _id: '$shopLocation._id', location: { $first: '$shopLocation' } } },
    { $replaceRoot: { newRoot: '$location' } },
    { $sort: { name: 1, _id: 1 } }
  ]),

  async findProducts({ filters, sort, skip, limit }) {
    const [result] = await Route.aggregate([
      // El rango de la barra depende de categoría, destino y búsqueda, sin recortarse a sí mismo.
      ...productPipeline({ ...filters, minPrice: undefined, maxPrice: undefined }),
      { $facet: {
        items: [
          ...variantPriceMatch(filters),
          { $sort: sortFields[sort] }, { $skip: skip }, { $limit: limit },
          { $project: productFields(filters.currency) }
        ],
        total: [...variantPriceMatch(filters), { $count: 'count' }],
        priceRange: [
          { $group: { _id: null, min: { $min: '$minPrice' }, max: { $max: '$maxPrice' } } },
          { $project: { _id: 0, min: { $toString: '$min' }, max: { $toString: '$max' }, currency: { $literal: filters.currency } } }
        ]
      } }
    ]);
    return {
      items: result.items, total: result.total[0]?.count || 0,
      priceRange: result.priceRange[0] || { min: null, max: null, currency: filters.currency }
    };
  },

  findProductById: (id, filters) => findProduct({ _id: objectId(id) }, filters),
  findProductBySlug: (slug, filters) => findProduct({ slug }, filters)
};
