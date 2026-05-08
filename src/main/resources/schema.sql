-- SmartAccountingTool 数据库初始化脚本
-- 由于使用 JPA ddl-auto: update，此脚本作为参考

CREATE DATABASE IF NOT EXISTS smart_accounting DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE smart_accounting;

-- 支出分类表
CREATE TABLE IF NOT EXISTS categories (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL,
    icon VARCHAR(10) NOT NULL DEFAULT '📌',
    color VARCHAR(7) NOT NULL DEFAULT '#FF9AA2',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 支出记录表
CREATE TABLE IF NOT EXISTS expenses (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    amount DECIMAL(10,2) NOT NULL,
    category_id BIGINT NOT NULL,
    description VARCHAR(200),
    expense_date DATE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 预算表
CREATE TABLE IF NOT EXISTS budgets (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    category_id BIGINT NOT NULL UNIQUE,
    amount DECIMAL(10,2) NOT NULL,
    period_type ENUM('WEEKLY','MONTHLY') NOT NULL DEFAULT 'MONTHLY',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 预置分类
INSERT INTO categories (name, icon, color) VALUES
    ('餐饮', '🍔', '#FF9AA2'),
    ('交通', '🚗', '#FFB7B2'),
    ('购物', '🛍️', '#FFDAC1'),
    ('娱乐', '🎮', '#B5EAD7'),
    ('住房', '🏠', '#C7CEEA'),
    ('医疗', '💊', '#E2F0CB'),
    ('教育', '📚', '#FFD3B6'),
    ('其他', '📌', '#D5E1DF');
