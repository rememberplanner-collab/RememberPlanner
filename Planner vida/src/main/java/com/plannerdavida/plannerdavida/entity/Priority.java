package com.plannerdavida.plannerdavida.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.LocalDate;

@Entity @Table(name="priorities")
public class Priority {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 @Column(nullable=false) private String title;
 @Column(nullable=false) private LocalDate priorityDate;
 private boolean completed=false;
 @JsonIgnore
 @ManyToOne(fetch=FetchType.LAZY, optional=false) @JoinColumn(name="user_id") private User user;
 public Priority() {}
 public Long getId(){return id;} public String getTitle(){return title;} public void setTitle(String v){title=v;}
 public LocalDate getPriorityDate(){return priorityDate;} public void setPriorityDate(LocalDate v){priorityDate=v;}
 public boolean isCompleted(){return completed;} public void setCompleted(boolean v){completed=v;}
 public User getUser(){return user;} public void setUser(User v){user=v;}
}
