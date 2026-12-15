package com.plannerdavida.plannerdavida.controller;

import com.plannerdavida.plannerdavida.entity.RecurringMagnet;
import com.plannerdavida.plannerdavida.repository.RecurringMagnetRepository;
import com.plannerdavida.plannerdavida.service.UserService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.time.LocalTime;
import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/recurring-magnets")
public class RecurringMagnetController {
    private final RecurringMagnetRepository repository;
    private final UserService users;

    public RecurringMagnetController(RecurringMagnetRepository repository, UserService users) {
        this.repository = repository;
        this.users = users;
    }

    @GetMapping
    public List<RecurringMagnet> all() {
        return repository.findByUserIdOrderByIdAsc(users.defaultUser().getId());
    }

    @PostMapping
    public RecurringMagnet create(@RequestBody RecurringMagnetRequest request) {
        if (request == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Request body is required");
        }

        String title = request.title() == null ? "" : request.title().trim();
        String description = request.description() == null ? null : request.description().trim();
        String icon = request.icon() == null || request.icon().isBlank() ? "📌" : request.icon().trim();
        String urgency = request.urgency() == null || request.urgency().isBlank() ? "good" : request.urgency();
        if (title.isEmpty() || title.length() > 120
                || (description != null && description.length() > 1000)
                || icon.length() > 80
                || !Set.of("good", "attention", "no-delay").contains(urgency)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid recurring magnet");
        }

        var user = users.defaultUser();
        Long userId = user.getId();
        return repository.findFirstByUserIdAndTitleIgnoreCase(userId, title)
                .orElseGet(() -> {
                    RecurringMagnet magnet = new RecurringMagnet();
                    magnet.setUser(user);
                    magnet.setTitle(title);
                    magnet.setDescription(description);
                    magnet.setIcon(icon);
                    magnet.setUrgency(urgency);
                    magnet.setStartTime(request.startTime());
                    magnet.setEndTime(request.endTime());
                    return repository.save(magnet);
                });
    }

    public record RecurringMagnetRequest(
            String title,
            String description,
            String icon,
            String urgency,
            LocalTime startTime,
            LocalTime endTime) {}
}
