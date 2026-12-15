package com.plannerdavida.plannerdavida.config;

import com.plannerdavida.plannerdavida.service.AuthService;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class AuthFilterTest {
    private static final String ALLOWED_ORIGIN = "https://rememberplanner.pages.dev";
    private final AuthService auth = mock(AuthService.class);
    private final AuthFilter filter = new AuthFilter(
            auth,
            "http://localhost:4200," + ALLOWED_ORIGIN
    );

    @Test
    void includesCorsHeaderOnUnauthorizedResponseForAllowedOrigin() throws Exception {
        when(auth.validate(null)).thenReturn(null);
        MockHttpServletRequest request = requestFrom(ALLOWED_ORIGIN);
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilterInternal(request, response, new MockFilterChain());

        assertEquals(401, response.getStatus());
        assertEquals(ALLOWED_ORIGIN, response.getHeader("Access-Control-Allow-Origin"));
        assertEquals("Origin", response.getHeader("Vary"));
    }

    @Test
    void doesNotAllowUnlistedOriginsOnUnauthorizedResponse() throws Exception {
        when(auth.validate(null)).thenReturn(null);
        MockHttpServletRequest request = requestFrom("https://malicious.example");
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilterInternal(request, response, new MockFilterChain());

        assertEquals(401, response.getStatus());
        assertNull(response.getHeader("Access-Control-Allow-Origin"));
    }

    private MockHttpServletRequest requestFrom(String origin) {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/medications");
        request.addHeader("Origin", origin);
        return request;
    }
}
