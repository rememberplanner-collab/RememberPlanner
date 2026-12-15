package com.plannerdavida.plannerdavida.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.LocalDate;

@Entity @Table(name="goals")
public class Goal {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 @Column(nullable=false) private String title;
 @Column(length=1000) private String description;
 private LocalDate dueDate;
 private Integer progress=0;
 private boolean completed=false;
 @JsonIgnore
 @ManyToOne(fetch=FetchType.LAZY, optional=false) @JoinColumn(name="user_id") private User user;
 public Goal() {}
 public Long getId(){return id;} public String getTitle(){return title;} public void setTitle(String v){title=v;}
 public String getDescription(){return description;} public void setDescription(String v){description=v;}
 public LocalDate getDueDate(){return dueDate;} public void setDueDate(LocalDate v){dueDate=v;}
 public Integer getProgress(){return progress;} public void setProgress(Integer v){progress=v;}
 public boolean isCompleted(){return completed;} public void setCompleted(boolean v){completed=v;}
 public User getUser(){return user;} public void setUser(User v){user=v;}
}
