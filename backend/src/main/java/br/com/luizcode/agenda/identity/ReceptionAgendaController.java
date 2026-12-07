package br.com.luizcode.agenda.identity;

import br.com.luizcode.agenda.catalog.CatalogRepository;
import br.com.luizcode.agenda.shared.BusinessException;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.*;
import org.springframework.web.bind.annotation.*;

@RestController
public class ReceptionAgendaController {
    public record Item(UUID id, String professionalName, String customerName, String serviceName,
                       Instant startsAt, Instant endsAt, String status) {}
    private final JdbcTemplate jdbc;
    private final CatalogRepository catalog;
    private final Clock clock;
    public ReceptionAgendaController(JdbcTemplate jdbc,CatalogRepository catalog,Clock clock) {
        this.jdbc = jdbc;
        this.catalog = catalog;
        this.clock = clock;
    }

    @GetMapping("/api/reception/agenda")
    @Transactional(readOnly=true, isolation=Isolation.REPEATABLE_READ)
    public List<Item> day(@AuthenticationPrincipal AgendaUser user,@RequestHeader("X-Agenda-Account") UUID expected,
                          @RequestParam LocalDate date) {
        ReceptionAccessController.checkAccount(user,expected);
        var business = user.businessId();
        var zone = ZoneId.of(catalog.business(business).zoneId());
        var today = LocalDate.now(clock.withZone(zone));
        if (date.isBefore(today.minusDays(365)) || date.isAfter(today.plusDays(365)))
            throw BusinessException.invalid("Escolha uma data até um ano antes ou depois de hoje.");
        return jdbc.query("""
            select a.id,p.name,a.customer_name,a.service_name,a.starts_at,a.ends_at,a.status
            from appointment a join professional p on p.id=a.professional_id and p.business_id=a.business_id
            where a.business_id=? and a.starts_at>=? and a.starts_at<? order by a.starts_at,p.name,a.id
            """, (r,n) -> new Item(r.getObject(1,UUID.class),r.getString(2),r.getString(3),r.getString(4),
                r.getObject(5,OffsetDateTime.class).toInstant(),r.getObject(6,OffsetDateTime.class).toInstant(),r.getString(7)),
            business,date.atStartOfDay(zone).toOffsetDateTime(),date.plusDays(1).atStartOfDay(zone).toOffsetDateTime());
    }
}
