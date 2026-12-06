import { db } from '../database/db.js';
import { AppError } from '../utils/errors.js';

export const restaurantService = {
  getAllRestaurants() {
    const restaurants = db
      .prepare(`
        SELECT 
          r.*,
          COUNT(m.id) as menu_items_count
        FROM restaurants r
        LEFT JOIN menu_items m ON r.id = m.restaurant_id AND m.is_available = 1
        GROUP BY r.id
        ORDER BY r.name ASC
      `)
      .all();

    const itemsStmt = db.prepare(`
      SELECT * FROM menu_items
      WHERE restaurant_id = ?
      ORDER BY category ASC, name ASC
    `);

    return restaurants.map((r) => ({
      ...r,
      menu_items: itemsStmt.all(r.id),
    }));
  },

  getRestaurantById(id) {
    const restaurant = db.prepare('SELECT * FROM restaurants WHERE id = ?').get(id);
    if (!restaurant) {
      throw new AppError('Restaurant not found', 404);
    }

    const menuItems = db
      .prepare('SELECT * FROM menu_items WHERE restaurant_id = ? ORDER BY category ASC, name ASC')
      .all(id);

    return { ...restaurant, menu_items: menuItems };
  },

  createRestaurant({ name, phone, default_delivery_fee, notes }) {
    const cleanName = (name || '').trim();
    if (!cleanName) {
      throw new AppError('Restaurant name is required');
    }

    const existing = db
      .prepare('SELECT id FROM restaurants WHERE LOWER(name) = LOWER(?)')
      .get(cleanName);
    if (existing) {
      throw new AppError(`Restaurant "${cleanName}" already exists`);
    }

    const fee = parseFloat(default_delivery_fee || 0);
    if (isNaN(fee) || fee < 0) {
      throw new AppError('Default delivery fee must be a non-negative number');
    }

    const result = db
      .prepare(
        'INSERT INTO restaurants (name, phone, default_delivery_fee, notes) VALUES (?, ?, ?, ?)'
      )
      .run(cleanName, (phone || '').trim(), Number(fee.toFixed(2)), (notes || '').trim());

    return this.getRestaurantById(result.lastInsertRowid);
  },

  updateRestaurant(id, { name, phone, default_delivery_fee, notes }) {
    const existing = this.getRestaurantById(id);
    const cleanName = name !== undefined ? name.trim() : existing.name;
    if (!cleanName) {
      throw new AppError('Restaurant name cannot be empty');
    }

    const duplicate = db
      .prepare('SELECT id FROM restaurants WHERE LOWER(name) = LOWER(?) AND id != ?')
      .get(cleanName, id);
    if (duplicate) {
      throw new AppError(`Another restaurant named "${cleanName}" already exists`);
    }

    const fee =
      default_delivery_fee !== undefined
        ? parseFloat(default_delivery_fee)
        : existing.default_delivery_fee;
    if (isNaN(fee) || fee < 0) {
      throw new AppError('Default delivery fee must be a non-negative number');
    }

    db.prepare(
      'UPDATE restaurants SET name = ?, phone = ?, default_delivery_fee = ?, notes = ? WHERE id = ?'
    ).run(
      cleanName,
      phone !== undefined ? phone.trim() : existing.phone,
      Number(fee.toFixed(2)),
      notes !== undefined ? notes.trim() : existing.notes,
      id
    );

    return this.getRestaurantById(id);
  },

  deleteRestaurant(id) {
    const result = db.prepare('DELETE FROM restaurants WHERE id = ?').run(id);
    if (result.changes === 0) {
      throw new AppError('Restaurant not found', 404);
    }
    return { success: true, message: 'Restaurant deleted successfully' };
  },

  addMenuItem(restaurantId, { name, price, category }) {
    this.getRestaurantById(restaurantId);

    const cleanName = (name || '').trim();
    if (!cleanName) {
      throw new AppError('Dish name is required');
    }

    const parsedPrice = parseFloat(price);
    if (isNaN(parsedPrice) || parsedPrice < 0) {
      throw new AppError('Dish price must be a non-negative number');
    }

    const cleanCategory = (category || 'Main').trim() || 'Main';

    const result = db
      .prepare(
        'INSERT INTO menu_items (restaurant_id, name, price, category) VALUES (?, ?, ?, ?)'
      )
      .run(restaurantId, cleanName, Number(parsedPrice.toFixed(2)), cleanCategory);

    return db.prepare('SELECT * FROM menu_items WHERE id = ?').get(result.lastInsertRowid);
  },

  updateMenuItem(itemId, { name, price, category, is_available }) {
    const existing = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(itemId);
    if (!existing) {
      throw new AppError('Menu item not found', 404);
    }

    const cleanName = name !== undefined ? name.trim() : existing.name;
    if (!cleanName) {
      throw new AppError('Dish name cannot be empty');
    }

    const parsedPrice = price !== undefined ? parseFloat(price) : existing.price;
    if (isNaN(parsedPrice) || parsedPrice < 0) {
      throw new AppError('Dish price must be a non-negative number');
    }

    const cleanCategory =
      category !== undefined ? category.trim() || 'Main' : existing.category;
    const available =
      is_available !== undefined ? (is_available ? 1 : 0) : existing.is_available;

    db.prepare(
      'UPDATE menu_items SET name = ?, price = ?, category = ?, is_available = ? WHERE id = ?'
    ).run(cleanName, Number(parsedPrice.toFixed(2)), cleanCategory, available, itemId);

    return db.prepare('SELECT * FROM menu_items WHERE id = ?').get(itemId);
  },

  deleteMenuItem(itemId) {
    const result = db.prepare('DELETE FROM menu_items WHERE id = ?').run(itemId);
    if (result.changes === 0) {
      throw new AppError('Menu item not found', 404);
    }
    return { success: true, message: 'Menu item removed' };
  },
};
