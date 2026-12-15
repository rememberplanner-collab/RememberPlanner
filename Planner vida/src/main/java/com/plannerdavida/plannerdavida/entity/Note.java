package com.plannerdavida.plannerdavida.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity @Table(name="notes")
public class Note {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 @Column(nullable=false) private String title;
 @Column(columnDefinition="text") private String content;
 private LocalDateTime createdAt;
 private LocalDateTime updatedAt;
 @JsonIgnore
 @ManyToOne(fetch=FetchType.LAZY, optional=false) @JoinColumn(name="user_id") private User user;
 @PrePersist void pre(){createdAt=LocalDateTime.now(); updatedAt=createdAt;}
 @PreUpdate void upd(){updatedAt=LocalDateTime.now();}
 public Note() {}
 public Long getId(){return id;} public String getTitle(){return title;} public void setTitle(String v){title=v;}
 public String getContent(){return content;} public void setContent(String v){content=v;}
 public LocalDateTime getCreatedAt(){return createdAt;} public LocalDateTime getUpdatedAt(){return updatedAt;}
 public User getUser(){return user;} public void setUser(User v){user=v;}
}
