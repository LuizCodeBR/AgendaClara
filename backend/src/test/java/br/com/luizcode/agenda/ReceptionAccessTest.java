package br.com.luizcode.agenda;

import static org.assertj.core.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import br.com.luizcode.agenda.identity.*;
import br.com.luizcode.agenda.scheduling.ScheduleModels.BookingRequest;
import br.com.luizcode.agenda.shared.BusinessException;
import java.util.UUID;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.mock.web.MockHttpSession;

class ReceptionAccessTest extends ApiTestBase {
    @Autowired ReceptionAccessService access;
    @Autowired UserDetailsService users;
    private final String email = UUID.randomUUID()+"@example.test";
    private final String password = "Senha de recepção individual!";
    private ReceptionAccessService.Issued invite() {
        return access.invite(BUSINESS,new ReceptionAccessService.Invite("Recepção de teste",email));
    }
    @AfterEach void cleanup() {
        jdbc.update("delete from reception_invite where email=?",email);
        jdbc.update("delete from app_user where email=?",email);
    }

    @Test void receptionReadsOnlyItsCompanyAndCannotManageAppointments() throws Exception {
        var issued = invite();
        access.accept(new ProfessionalAccessService.Accept(issued.token(),password));
        var login = mvc.perform(post("/api/auth/login").with(csrf()).param("username",email).param("password",password))
            .andExpect(status().isNoContent()).andReturn();
        var session = (MockHttpSession)login.getRequest().getSession(false);
        var reception = (AgendaUser)users.loadUserByUsername(email);
        mvc.perform(get("/api/auth/me").session(session)).andExpect(jsonPath("$.role").value("RECEPTION"));
        schedule.book(catalog.business(BUSINESS),request("09:00"));
        schedule.book(catalog.business(BUSINESS),new BookingRequest(UUID.randomUUID(),SECOND_PROFESSIONAL,SERVICE,at("10:00"),"Cliente da colega","11999991234"));
        schedule.book(catalog.business(OTHER_BUSINESS),new BookingRequest(UUID.randomUUID(),OTHER_PROFESSIONAL,OTHER_SERVICE,at("10:00"),"Cliente de fora","11999991234"));
        var rows = mvc.perform(get("/api/reception/agenda").param("date",DATE.toString()).session(session)
            .header("X-Agenda-Account",reception.id())).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(2))
            .andExpect(jsonPath("$[1].customerName").value("Cliente da colega")).andReturn().getResponse().getContentAsString();
        assertThat(rows).doesNotContain("Cliente de fora","customerPhone","price","reference");
        mvc.perform(get("/api/admin/agenda").session(session)).andExpect(status().isForbidden());
        mvc.perform(get("/api/professional/agenda").session(session)).andExpect(status().isForbidden());
        mvc.perform(post("/api/admin/reception-access/invite").session(session).with(csrf())).andExpect(status().isForbidden());
        mvc.perform(post("/api/reception/agenda").session(session).with(csrf())).andExpect(status().isForbidden());
        mvc.perform(get("/api/reception/agenda").session(session).header("X-Agenda-Account",owner().id())
            .param("date",DATE.toString())).andExpect(status().isPreconditionFailed());
        mvc.perform(get("/api/reception/agenda").param("date",DATE.toString())).andExpect(status().isUnauthorized());
        assertThatThrownBy(() -> access.revoke(OTHER_BUSINESS,reception.id(),0)).isInstanceOf(BusinessException.class);
        access.revoke(BUSINESS,reception.id(),reception.credentialsVersion());
        mvc.perform(get("/api/reception/agenda").session(session).header("X-Agenda-Account",reception.id())
            .param("date",DATE.toString())).andExpect(status().isUnauthorized());
    }
    @Test void revokedOrExpiredInvitesCannotActivateAndReactivationRequiresANewPassword() {
        var old = invite();
        var entry = access.list(BUSINESS).stream().filter(i -> i.email().equals(email)).findFirst().orElseThrow();
        access.cancel(BUSINESS,entry.id());
        assertThatThrownBy(() -> access.accept(new ProfessionalAccessService.Accept(old.token(),password))).isInstanceOf(BusinessException.class);
        var expired = invite();
        jdbc.update("update reception_invite set expires_at=? where email=?",at("09:00").minusDays(5),email);
        assertThatThrownBy(() -> access.preview(expired.token())).isInstanceOf(BusinessException.class);
        var active = invite();
        access.accept(new ProfessionalAccessService.Accept(active.token(),password));
        assertThatThrownBy(() -> access.accept(new ProfessionalAccessService.Accept(active.token(),password))).isInstanceOf(BusinessException.class);
        var account = (AgendaUser)users.loadUserByUsername(email);
        access.revoke(BUSINESS,account.id(),account.credentialsVersion());
        var next = invite();
        access.accept(new ProfessionalAccessService.Accept(next.token(),password+"2"));
        var renewed = (AgendaUser)users.loadUserByUsername(email);
        assertThat(renewed.id()).isEqualTo(account.id());
        assertThat(renewed.credentialsVersion()).isGreaterThan(account.credentialsVersion());
        assertThat(renewed.role()).isEqualTo("RECEPTION");
    }
}
