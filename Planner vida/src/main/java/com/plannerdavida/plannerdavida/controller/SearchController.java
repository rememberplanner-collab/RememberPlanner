package com.plannerdavida.plannerdavida.controller;

import com.plannerdavida.plannerdavida.entity.*;
import com.plannerdavida.plannerdavida.repository.*;
import com.plannerdavida.plannerdavida.service.UserService;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
@RequestMapping("/api/search")
public class SearchController {
    private final UserService users; private final GoalRepository goals; private final HabitRepository habits; private final NoteRepository notes;
    public SearchController(UserService users, GoalRepository goals, HabitRepository habits, NoteRepository notes){
        this.users=users;this.goals=goals;this.habits=habits;this.notes=notes;
    }
    @GetMapping
    public List<Map<String,Object>> search(@RequestParam String q){
        String term=q==null?"":q.trim().toLowerCase();
        if(term.isBlank()) return List.of();
        Long uid=users.defaultUser().getId();
        List<Map<String,Object>> out=new ArrayList<>();
        goals.findByUserIdOrderByDueDateAsc(uid).stream().filter(x->contains(x.getTitle(),x.getDescription(),term))
            .forEach(x->out.add(Map.of("type","Meta","title",x.getTitle(),"route","/goals")));
        habits.findByUserIdAndActiveTrueOrderByIdAsc(uid).stream().filter(x->contains(x.getName(),x.getDescription(),term))
            .forEach(x->out.add(Map.of("type","Hábito","title",x.getName(),"route","/habits")));
        notes.findByUserIdOrderByUpdatedAtDesc(uid).stream().filter(x->contains(x.getTitle(),x.getContent(),term))
            .forEach(x->out.add(Map.of("type","Nota","title",x.getTitle(),"route","/notes")));
        return out.stream().limit(12).toList();
    }
    private boolean contains(String a,String b,String term){return (a!=null&&a.toLowerCase().contains(term))||(b!=null&&b.toLowerCase().contains(term));}
}
