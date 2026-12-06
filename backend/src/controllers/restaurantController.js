import { restaurantService } from '../services/restaurantService.js';
import { broadcastEvent } from '../utils/realtime.js';

export const restaurantController = {
  getAll(req, res, next) {
    try {
      const restaurants = restaurantService.getAllRestaurants();
      res.json({ success: true, data: restaurants });
    } catch (err) {
      next(err);
    }
  },

  getById(req, res, next) {
    try {
      const restaurant = restaurantService.getRestaurantById(req.params.id);
      res.json({ success: true, data: restaurant });
    } catch (err) {
      next(err);
    }
  },

  create(req, res, next) {
    try {
      const restaurant = restaurantService.createRestaurant(req.body);
      broadcastEvent('restaurant:updated', { action: 'created', restaurant_id: restaurant.id });
      res.status(201).json({
        success: true,
        data: restaurant,
        message: `Restaurant "${restaurant.name}" added!`,
      });
    } catch (err) {
      next(err);
    }
  },

  update(req, res, next) {
    try {
      const restaurant = restaurantService.updateRestaurant(req.params.id, req.body);
      broadcastEvent('restaurant:updated', { action: 'updated', restaurant_id: restaurant.id });
      res.json({
        success: true,
        data: restaurant,
        message: 'Restaurant updated successfully',
      });
    } catch (err) {
      next(err);
    }
  },

  delete(req, res, next) {
    try {
      const result = restaurantService.deleteRestaurant(req.params.id);
      broadcastEvent('restaurant:updated', {
        action: 'deleted',
        restaurant_id: Number(req.params.id),
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  addMenuItem(req, res, next) {
    try {
      const item = restaurantService.addMenuItem(req.params.id, req.body);
      broadcastEvent('restaurant:updated', {
        action: 'menu_item_added',
        restaurant_id: Number(req.params.id),
      });
      res.status(201).json({
        success: true,
        data: item,
        message: `"${item.name}" added to menu`,
      });
    } catch (err) {
      next(err);
    }
  },

  updateMenuItem(req, res, next) {
    try {
      const item = restaurantService.updateMenuItem(req.params.itemId, req.body);
      broadcastEvent('restaurant:updated', {
        action: 'menu_item_updated',
        restaurant_id: item.restaurant_id,
      });
      res.json({
        success: true,
        data: item,
        message: 'Menu item updated',
      });
    } catch (err) {
      next(err);
    }
  },

  deleteMenuItem(req, res, next) {
    try {
      const result = restaurantService.deleteMenuItem(req.params.itemId);
      broadcastEvent('restaurant:updated', { action: 'menu_item_deleted' });
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
};
