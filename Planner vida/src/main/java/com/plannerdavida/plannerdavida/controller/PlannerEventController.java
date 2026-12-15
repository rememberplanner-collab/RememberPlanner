package com.plannerdavida.plannerdavida.controller;
import com.plannerdavida.plannerdavida.entity.PlannerEvent;
import com.plannerdavida.plannerdavida.repository.PlannerEventRepository;
import com.plannerdavida.plannerdavida.service.EmergencyAlertService;
import com.plannerdavida.plannerdavida.service.UserService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.time.LocalDate; import java.util.*;

@RestController @RequestMapping("/api/events")
public class PlannerEventController {
 private final PlannerEventRepository repo; private final UserService users; private final EmergencyAlertService emergencyAlerts;
 public PlannerEventController(PlannerEventRepository repo,UserService users,EmergencyAlertService emergencyAlerts){this.repo=repo;this.users=users;this.emergencyAlerts=emergencyAlerts;}
 @GetMapping("/day") public List<PlannerEvent> day(@RequestParam LocalDate date){return repo.findByUserIdAndEventDateOrderByStartTimeAsc(users.defaultUser().getId(),date);}
 @GetMapping("/range") public List<PlannerEvent> range(@RequestParam LocalDate start,@RequestParam LocalDate end){return repo.findByUserIdAndEventDateBetweenOrderByEventDateAscStartTimeAsc(users.defaultUser().getId(),start,end);}
 @PostMapping public PlannerEvent create(@RequestBody PlannerEvent x){x.setUser(users.defaultUser());if(x.getUrgency()==null||x.getUrgency().isBlank())x.setUrgency("good");PlannerEvent saved=repo.save(x);if("no-delay".equals(saved.getUrgency()))emergencyAlerts.urgentEventCreated(saved);return saved;}
 @PutMapping("/{id}") public PlannerEvent update(@PathVariable Long id,@RequestBody PlannerEvent d){var x=repo.findByIdAndUserId(id,users.defaultUser().getId()).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));x.setTitle(d.getTitle());x.setDescription(d.getDescription());x.setEventDate(d.getEventDate());x.setStartTime(d.getStartTime());x.setEndTime(d.getEndTime());x.setIcon(d.getIcon());if(d.getUrgency()!=null&&!d.getUrgency().isBlank())x.setUrgency(d.getUrgency());x.setCompleted(d.isCompleted());PlannerEvent saved=repo.save(x);if("no-delay".equals(saved.getUrgency()))emergencyAlerts.urgentEventCreated(saved);return saved;}
 @DeleteMapping("/{id}") public void delete(@PathVariable Long id){PlannerEvent x=repo.findByIdAndUserId(id,users.defaultUser().getId()).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));repo.delete(x);}
}
