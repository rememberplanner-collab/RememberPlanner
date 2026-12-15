package com.plannerdavida.plannerdavida.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalTime;

@Entity @Table(name="reminders")
public class Reminder {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 @Column(nullable=false) private String title;
 private LocalDate reminderDate;
 private LocalTime reminderTime;
 private boolean completed=false;
 @JsonIgnore
 @ManyToOne(fetch=FetchType.LAZY, optional=false) @JoinColumn(name="user_id") private User user;
 public Reminder() {}
 public Long getId(){return id;} public String getTitle(){return title;} public void setTitle(String v){title=v;}
 public LocalDate getReminderDate(){return reminderDate;} public void setReminderDate(LocalDate v){reminderDate=v;}
 public LocalTime getReminderTime(){return reminderTime;} public void setReminderTime(LocalTime v){reminderTime=v;}
 public boolean isCompleted(){return completed;} public void setCompleted(boolean v){completed=v;}
 public User getUser(){return user;} public void setUser(User v){user=v;}
}
