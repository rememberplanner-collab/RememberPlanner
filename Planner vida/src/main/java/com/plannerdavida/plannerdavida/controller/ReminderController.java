package com.plannerdavida.plannerdavida.controller;

import com.plannerdavida.plannerdavida.entity.Reminder;
import com.plannerdavida.plannerdavida.repository.ReminderRepository;
import com.plannerdavida.plannerdavida.service.UserService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.util.*;

@RestController
@RequestMapping("/api/reminders")
public class ReminderController {
    private final ReminderRepository repository;
    private final UserService users;
    public ReminderController(ReminderRepository repository, UserService users) { this.repository=repository; this.users=users; }


@GetMapping public List<Reminder> all(){return repository.findByUserIdAndReminderDateGreaterThanEqualOrderByReminderDateAscReminderTimeAsc(users.defaultUser().getId(),java.time.LocalDate.now());}
@PostMapping public Reminder create(@RequestBody Reminder x){x.setUser(users.defaultUser());return repository.save(x);}
@PutMapping("/{id}") public Reminder update(@PathVariable Long id,@RequestBody Reminder d){var x=repository.findByIdAndUserId(id,users.defaultUser().getId()).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));x.setTitle(d.getTitle());x.setReminderDate(d.getReminderDate());x.setReminderTime(d.getReminderTime());x.setCompleted(d.isCompleted());return repository.save(x);}
@DeleteMapping("/{id}") public void delete(@PathVariable Long id){Reminder x=repository.findByIdAndUserId(id,users.defaultUser().getId()).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));repository.delete(x);}

}
