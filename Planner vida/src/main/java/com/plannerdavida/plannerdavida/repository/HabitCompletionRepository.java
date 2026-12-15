package com.plannerdavida.plannerdavida.repository;

import com.plannerdavida.plannerdavida.entity.HabitCompletion;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.*;

public interface HabitCompletionRepository extends JpaRepository<HabitCompletion, Long> {

    @Query("select count(hc) from HabitCompletion hc where hc.habit.user.id = :userId")
    long countByHabitUserId(@Param("userId") Long userId);

    @Modifying
    @Query("delete from HabitCompletion hc where hc.habit.user.id = :userId")
    int deleteAllByHabitUserId(@Param("userId") Long userId);

    Optional<HabitCompletion> findByHabitIdAndCompletionDateAndHabitUserId(
            Long habitId,
            LocalDate date,
            Long userId
    );

    void deleteByHabitId(Long habitId);

    @EntityGraph(attributePaths = "habit")
    @Query("""
        select hc
        from HabitCompletion hc
        where hc.completionDate = :date
          and hc.habit.user.id = :userId
        order by hc.habit.id
    """)
    List<HabitCompletion> findByCompletionDate(
            @Param("date") LocalDate date,
            @Param("userId") Long userId
    );

    @EntityGraph(attributePaths = "habit")
    @Query("""
        select hc
        from HabitCompletion hc
        where hc.completionDate between :start and :end
          and hc.habit.user.id = :userId
        order by hc.completionDate
    """)
    List<HabitCompletion> findByCompletionDateBetween(
            @Param("start") LocalDate start,
            @Param("end") LocalDate end,
            @Param("userId") Long userId
    );

    @Query("""
        select hc.habit.id
        from HabitCompletion hc
        where hc.completionDate = :date
          and hc.habit.user.id = :userId
    """)
    List<Long> findCompletedHabitIdsByDate(
            @Param("date") LocalDate date,
            @Param("userId") Long userId
    );
}
