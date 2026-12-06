import { restaurantService } from '../services/restaurantService.js';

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
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  addMenuItem(req, res, next) {
    try {
      const item = restaurantService.addMenuItem(req.params.id, req.body);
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
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
};
