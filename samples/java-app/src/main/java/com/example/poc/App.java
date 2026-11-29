package com.example.poc;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import java.time.LocalDate;
import java.util.Map;
import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;

/**
 * Minimal application so the sample compiles against its dependencies.
 *
 * <p>Safety: the PoC never runs {@link #main}. Even if run, it logs only a constant string and
 * serializes constant data — no external input ever reaches Log4j or Jackson.
 */
public final class App {

  private static final Logger LOG = LogManager.getLogger(App.class);
  private static final ObjectMapper MAPPER = new ObjectMapper().registerModule(new JavaTimeModule());

  private App() {}

  static String releaseInfoJson() throws Exception {
    return MAPPER.writeValueAsString(Map.of("app", "poc-java-app", "released", LocalDate.of(2026, 1, 1)));
  }

  public static void main(String[] args) throws Exception {
    LOG.info("poc-java-app started");
    System.out.println(releaseInfoJson());
  }
}
