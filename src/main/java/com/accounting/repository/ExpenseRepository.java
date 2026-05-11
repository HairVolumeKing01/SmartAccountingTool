package com.accounting.repository;

import com.accounting.entity.Expense;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public interface ExpenseRepository extends JpaRepository<Expense, Long> {

    void deleteByUserId(Long userId);

    List<Expense> findByUserIdAndExpenseDateBetweenOrderByCreatedAtDesc(Long userId, LocalDate start, LocalDate end);

    List<Expense> findByUserIdAndCategoryIdAndExpenseDateBetween(Long userId, Long categoryId, LocalDate start, LocalDate end);

    @Query("SELECT COALESCE(SUM(e.amount), 0) FROM Expense e WHERE e.userId = :userId AND e.category.id = :categoryId AND e.expenseDate BETWEEN :start AND :end")
    BigDecimal sumAmountByCategoryAndDateRange(@Param("userId") Long userId, @Param("categoryId") Long categoryId, @Param("start") LocalDate start, @Param("end") LocalDate end);

    @Query("SELECT e.category.id, COALESCE(SUM(e.amount), 0) FROM Expense e WHERE e.userId = :userId AND e.expenseDate BETWEEN :start AND :end GROUP BY e.category.id")
    List<Object[]> sumGroupByCategory(@Param("userId") Long userId, @Param("start") LocalDate start, @Param("end") LocalDate end);

}
