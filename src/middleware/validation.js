const Joi = require('joi');
const logger = require('../utils/logger');

const validate = (schema) => {
  return (req, res, next) => {
    const { error } = schema.validate(req.body);
    
    if (error) {
      logger.warn('Validation error:', error.details[0].message);
      return res.status(400).json({
        success: false,
        error: error.details[0].message
      });
    }
    
    next();
  };
};

const schemas = {
  register: Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().min(6).required(),
    full_name: Joi.string().min(2).max(255).required(),
    phone: Joi.string().pattern(/^[+]?[1-9][\d]{0,15}$/).optional(),
    role: Joi.string().valid('user', 'admin').optional()
  }),
  
  login: Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().required()
  }),
  
  createShow: Joi.object({
    name: Joi.string().min(1).max(255).required(),
    description: Joi.string().max(1000).optional(),
    show_type: Joi.string().valid('movie', 'bus', 'doctor', 'event').required(),
    start_time: Joi.date().iso().greater('now').required(),
    end_time: Joi.date().iso().greater(Joi.ref('start_time')).optional(),
    total_seats: Joi.number().integer().min(1).max(1000).required(),
    price: Joi.number().min(0).precision(2).required()
  }),
  
  createBooking: Joi.object({
    show_id: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).required(),
    seats_requested: Joi.number().integer().min(1).max(10).required()
  }),
  
  confirmBooking: Joi.object({
    booking_reference: Joi.string().pattern(/^BK-[A-Z0-9]{8}$/).required()
  }),
  
  updateProfile: Joi.object({
    full_name: Joi.string().min(2).max(255).optional(),
    phone: Joi.string().pattern(/^[+]?[1-9][\d]{0,15}$/).optional()
  }),
  
  changePassword: Joi.object({
    current_password: Joi.string().required(),
    new_password: Joi.string().min(6).required()
  })
};

module.exports = {
  validate,
  schemas
};